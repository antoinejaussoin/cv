import pg from "pg";
import seedCv from "../data/seed";
import type {
  Cv,
  CvRevision,
  CvStyle,
  CvStyleRevision,
  CvVersion,
} from "../types";
import { getDefaultPdfCss, getDefaultSiteCss } from "./default-css";
import { getDatabaseUrl } from "./env";
import { applyPatch, computePatch, looksLikeFullCv } from "./patch";
import { parseCv } from "./validate";

const { Pool } = pg;

let pool: pg.Pool | undefined;
let ready: Promise<void> | undefined;

function getPool(): pg.Pool {
  if (!pool) {
    pool = new Pool({ connectionString: getDatabaseUrl() });
  }
  return pool;
}

function mapVersion(
  row: {
    id: string;
    slug: string | null;
    is_canonical: boolean;
    label: string;
    data: unknown;
    style_id: string;
    created_at: Date;
    updated_at: Date;
  },
  canonicalData?: Cv,
): CvVersion {
  const data = row.is_canonical
    ? parseCv(row.data)
    : applyPatch(canonicalData ?? parseCv(row.data), row.data);

  return {
    id: row.id,
    slug: row.slug,
    isCanonical: row.is_canonical,
    label: row.label,
    data,
    styleId: row.style_id,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

function mapRevision(row: {
  id: string;
  version_id: string;
  label: string;
  slug: string | null;
  data: unknown;
  note: string;
  created_at: Date;
}): CvRevision {
  return {
    id: row.id,
    versionId: row.version_id,
    label: row.label,
    slug: row.slug,
    data: parseCv(row.data),
    note: row.note,
    createdAt: row.created_at.toISOString(),
  };
}

function mapStyle(row: {
  id: string;
  label: string;
  is_default: boolean;
  site_css: string;
  pdf_css: string;
  created_at: Date;
  updated_at: Date;
}): CvStyle {
  return {
    id: row.id,
    label: row.label,
    isDefault: row.is_default,
    siteCss: row.site_css,
    pdfCss: row.pdf_css,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

function mapStyleRevision(row: {
  id: string;
  style_id: string;
  label: string;
  site_css: string;
  pdf_css: string;
  note: string;
  created_at: Date;
}): CvStyleRevision {
  return {
    id: row.id,
    styleId: row.style_id,
    label: row.label,
    siteCss: row.site_css,
    pdfCss: row.pdf_css,
    note: row.note,
    createdAt: row.created_at.toISOString(),
  };
}

async function migrate(): Promise<void> {
  await getPool().query(`
    CREATE TABLE IF NOT EXISTS cv_versions (
      id UUID PRIMARY KEY,
      slug TEXT UNIQUE,
      is_canonical BOOLEAN NOT NULL DEFAULT FALSE,
      label TEXT NOT NULL,
      data JSONB NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `);

  await getPool().query(`
    CREATE UNIQUE INDEX IF NOT EXISTS cv_versions_one_canonical
      ON cv_versions (is_canonical)
      WHERE is_canonical;
  `);

  await getPool().query(`
    CREATE TABLE IF NOT EXISTS cv_revisions (
      id UUID PRIMARY KEY,
      version_id UUID NOT NULL REFERENCES cv_versions(id) ON DELETE CASCADE,
      label TEXT NOT NULL,
      slug TEXT,
      data JSONB NOT NULL,
      note TEXT NOT NULL DEFAULT 'Saved',
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `);

  await getPool().query(`
    CREATE INDEX IF NOT EXISTS cv_revisions_version_created
      ON cv_revisions (version_id, created_at DESC);
  `);

  await getPool().query(`
    CREATE TABLE IF NOT EXISTS cv_styles (
      id UUID PRIMARY KEY,
      label TEXT NOT NULL,
      is_default BOOLEAN NOT NULL DEFAULT FALSE,
      site_css TEXT NOT NULL,
      pdf_css TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `);

  await getPool().query(`
    CREATE UNIQUE INDEX IF NOT EXISTS cv_styles_one_default
      ON cv_styles (is_default)
      WHERE is_default;
  `);

  await getPool().query(`
    CREATE TABLE IF NOT EXISTS cv_style_revisions (
      id UUID PRIMARY KEY,
      style_id UUID NOT NULL REFERENCES cv_styles(id) ON DELETE CASCADE,
      label TEXT NOT NULL,
      site_css TEXT NOT NULL,
      pdf_css TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT 'Saved',
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `);

  await getPool().query(`
    CREATE INDEX IF NOT EXISTS cv_style_revisions_style_created
      ON cv_style_revisions (style_id, created_at DESC);
  `);

  await getPool().query(`
    ALTER TABLE cv_versions
      ADD COLUMN IF NOT EXISTS style_id UUID;
  `);
}

async function seedDefaultStyle(): Promise<CvStyle> {
  const existing = await getPool().query(
    "SELECT * FROM cv_styles WHERE is_default = TRUE LIMIT 1",
  );
  if (existing.rows[0]) {
    return mapStyle(existing.rows[0]);
  }

  const id = crypto.randomUUID();
  const siteCss = getDefaultSiteCss();
  const pdfCss = getDefaultPdfCss();
  const result = await getPool().query(
    `INSERT INTO cv_styles (id, label, is_default, site_css, pdf_css)
     VALUES ($1, $2, TRUE, $3, $4)
     RETURNING *`,
    [id, "Default", siteCss, pdfCss],
  );
  const style = mapStyle(result.rows[0]);
  await insertStyleRevision({
    styleId: style.id,
    label: style.label,
    siteCss: style.siteCss,
    pdfCss: style.pdfCss,
    note: "Initial",
  });
  return style;
}

async function backfillStyleIds(): Promise<void> {
  const style = await seedDefaultStyle();
  await getPool().query(
    "UPDATE cv_versions SET style_id = $1 WHERE style_id IS NULL",
    [style.id],
  );
  await getPool().query(`
    ALTER TABLE cv_versions
      ALTER COLUMN style_id SET NOT NULL;
  `);
  await getPool().query(`
    DO $$
    BEGIN
      ALTER TABLE cv_versions
        ADD CONSTRAINT cv_versions_style_id_fkey
        FOREIGN KEY (style_id) REFERENCES cv_styles(id);
    EXCEPTION
      WHEN duplicate_object THEN NULL;
    END $$;
  `);
}

async function seedIfEmpty(): Promise<void> {
  const result = await getPool().query<{ count: string }>(
    "SELECT COUNT(*)::text AS count FROM cv_versions",
  );

  if (Number(result.rows[0]?.count ?? 0) > 0) {
    return;
  }

  const style = await seedDefaultStyle();
  const id = crypto.randomUUID();
  const data = parseCv(seedCv);
  await getPool().query(
    `INSERT INTO cv_versions (id, slug, is_canonical, label, data, style_id)
     VALUES ($1, NULL, TRUE, $2, $3::jsonb, $4)`,
    [id, "Canonical", JSON.stringify(data), style.id],
  );
  await insertRevision({
    versionId: id,
    label: "Canonical",
    slug: null,
    data,
    note: "Initial",
  });
}

async function readCanonicalData(): Promise<Cv> {
  const result = await getPool().query(
    "SELECT data FROM cv_versions WHERE is_canonical = TRUE LIMIT 1",
  );
  const row = result.rows[0];
  if (!row) {
    throw new Error("Canonical CV is missing.");
  }
  return parseCv(row.data);
}

async function migrateCustomVersionsToPatches(): Promise<void> {
  const canonical = await readCanonicalData();
  const result = await getPool().query<{ id: string; data: unknown }>(
    "SELECT id, data FROM cv_versions WHERE is_canonical = FALSE",
  );

  for (const row of result.rows) {
    if (!looksLikeFullCv(row.data)) {
      continue;
    }

    const patch = computePatch(canonical, parseCv(row.data));
    await getPool().query(
      "UPDATE cv_versions SET data = $2::jsonb WHERE id = $1",
      [row.id, JSON.stringify(patch)],
    );
  }
}

async function backfillRevisions(): Promise<void> {
  const result = await getPool().query<{
    id: string;
    label: string;
    slug: string | null;
    data: unknown;
  }>(
    `SELECT v.id, v.label, v.slug, v.data
     FROM cv_versions v
     WHERE NOT EXISTS (
       SELECT 1 FROM cv_revisions r WHERE r.version_id = v.id
     )`,
  );

  for (const row of result.rows) {
    await insertRevision({
      versionId: row.id,
      label: row.label,
      slug: row.slug,
      data: parseCv(row.data),
      note: "Initial",
    });
  }
}

async function backfillStyleRevisions(): Promise<void> {
  const result = await getPool().query<{
    id: string;
    label: string;
    site_css: string;
    pdf_css: string;
  }>(
    `SELECT s.id, s.label, s.site_css, s.pdf_css
     FROM cv_styles s
     WHERE NOT EXISTS (
       SELECT 1 FROM cv_style_revisions r WHERE r.style_id = s.id
     )`,
  );

  for (const row of result.rows) {
    await insertStyleRevision({
      styleId: row.id,
      label: row.label,
      siteCss: row.site_css,
      pdfCss: row.pdf_css,
      note: "Initial",
    });
  }
}

async function insertRevision(input: {
  versionId: string;
  label: string;
  slug: string | null;
  data: Cv;
  note: string;
}): Promise<CvRevision> {
  const result = await getPool().query(
    `INSERT INTO cv_revisions (id, version_id, label, slug, data, note)
     VALUES ($1, $2, $3, $4, $5::jsonb, $6)
     RETURNING *`,
    [
      crypto.randomUUID(),
      input.versionId,
      input.label,
      input.slug,
      JSON.stringify(parseCv(input.data)),
      input.note,
    ],
  );
  return mapRevision(result.rows[0]);
}

async function insertStyleRevision(input: {
  styleId: string;
  label: string;
  siteCss: string;
  pdfCss: string;
  note: string;
}): Promise<CvStyleRevision> {
  const result = await getPool().query(
    `INSERT INTO cv_style_revisions (id, style_id, label, site_css, pdf_css, note)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [
      crypto.randomUUID(),
      input.styleId,
      input.label,
      input.siteCss,
      input.pdfCss,
      input.note,
    ],
  );
  return mapStyleRevision(result.rows[0]);
}

export async function ensureDatabase(): Promise<void> {
  if (!ready) {
    ready = (async () => {
      await migrate();
      await seedDefaultStyle();
      await seedIfEmpty();
      await backfillStyleIds();
      await migrateCustomVersionsToPatches();
      await backfillRevisions();
      await backfillStyleRevisions();
    })().catch((error) => {
      ready = undefined;
      throw error;
    });
  }

  await ready;
}

export async function listVersions(): Promise<CvVersion[]> {
  await ensureDatabase();
  const result = await getPool().query(
    `SELECT * FROM cv_versions
     ORDER BY is_canonical DESC, updated_at DESC`,
  );
  const canonical = await readCanonicalData();
  return result.rows.map((row) => mapVersion(row, canonical));
}

export async function getCanonicalVersion(): Promise<CvVersion> {
  await ensureDatabase();
  const result = await getPool().query(
    "SELECT * FROM cv_versions WHERE is_canonical = TRUE LIMIT 1",
  );
  const row = result.rows[0];
  if (!row) {
    throw new Error("Canonical CV is missing.");
  }
  return mapVersion(row);
}

export async function getVersionById(id: string): Promise<CvVersion | null> {
  await ensureDatabase();
  const result = await getPool().query(
    "SELECT * FROM cv_versions WHERE id = $1",
    [id],
  );
  if (!result.rows[0]) {
    return null;
  }
  const canonical = result.rows[0].is_canonical
    ? undefined
    : await readCanonicalData();
  return mapVersion(result.rows[0], canonical);
}

export async function getVersionBySlug(slug: string): Promise<CvVersion | null> {
  await ensureDatabase();
  const result = await getPool().query(
    "SELECT * FROM cv_versions WHERE slug = $1",
    [slug],
  );
  if (!result.rows[0]) {
    return null;
  }
  return mapVersion(result.rows[0], await readCanonicalData());
}

export async function createVersion(input: {
  slug: string;
  label: string;
  sourceId: string;
}): Promise<CvVersion> {
  await ensureDatabase();
  const source = await getPool().query<{
    is_canonical: boolean;
    data: unknown;
    style_id: string;
  }>("SELECT is_canonical, data, style_id FROM cv_versions WHERE id = $1", [
    input.sourceId,
  ]);

  if (!source.rows[0]) {
    throw new Error("Source version not found.");
  }

  const id = crypto.randomUUID();
  const canonical = await readCanonicalData();
  const patch = source.rows[0].is_canonical ? {} : source.rows[0].data;
  const result = await getPool().query(
    `INSERT INTO cv_versions (id, slug, is_canonical, label, data, style_id)
     VALUES ($1, $2, FALSE, $3, $4::jsonb, $5)
     RETURNING *`,
    [id, input.slug, input.label, JSON.stringify(patch), source.rows[0].style_id],
  );
  const version = mapVersion(result.rows[0], canonical);
  await insertRevision({
    versionId: version.id,
    label: version.label,
    slug: version.slug,
    data: version.data,
    note: "Created",
  });
  return version;
}

export async function updateVersion(
  id: string,
  input: {
    slug?: string | null;
    label?: string;
    data: Cv;
    styleId?: string;
    note?: string;
  },
): Promise<CvVersion> {
  await ensureDatabase();
  const current = await getVersionById(id);
  if (!current) {
    throw new Error("Version not found.");
  }

  const slug = current.isCanonical ? null : (input.slug ?? current.slug);
  const label = input.label ?? current.label;
  const styleId = input.styleId ?? current.styleId;
  const style = await getStyleById(styleId);
  if (!style) {
    throw new Error("Style not found.");
  }
  const resolved = parseCv(input.data);
  const canonical = current.isCanonical ? resolved : await readCanonicalData();
  const stored = current.isCanonical
    ? resolved
    : computePatch(canonical, resolved);

  const result = await getPool().query(
    `UPDATE cv_versions
     SET slug = $2, label = $3, data = $4::jsonb, style_id = $5, updated_at = now()
     WHERE id = $1
     RETURNING *`,
    [id, slug, label, JSON.stringify(stored), styleId],
  );
  const version = mapVersion(result.rows[0], canonical);
  await insertRevision({
    versionId: version.id,
    label: version.label,
    slug: version.slug,
    data: version.data,
    note: input.note ?? "Saved",
  });
  return version;
}

export async function listCustomVersions(): Promise<CvVersion[]> {
  const versions = await listVersions();
  return versions.filter((version) => !version.isCanonical);
}

export async function listVersionsByStyle(styleId: string): Promise<CvVersion[]> {
  const versions = await listVersions();
  return versions.filter((version) => version.styleId === styleId);
}

export async function deleteVersion(id: string): Promise<void> {
  await ensureDatabase();
  const current = await getVersionById(id);
  if (!current) {
    throw new Error("Version not found.");
  }
  if (current.isCanonical) {
    throw new Error("The canonical CV cannot be deleted.");
  }
  await getPool().query("DELETE FROM cv_versions WHERE id = $1", [id]);
}

export async function listRevisions(versionId: string): Promise<CvRevision[]> {
  await ensureDatabase();
  const result = await getPool().query(
    `SELECT * FROM cv_revisions
     WHERE version_id = $1
     ORDER BY created_at DESC`,
    [versionId],
  );
  return result.rows.map(mapRevision);
}

export async function getRevisionById(
  versionId: string,
  revisionId: string,
): Promise<CvRevision | null> {
  await ensureDatabase();
  const result = await getPool().query(
    "SELECT * FROM cv_revisions WHERE version_id = $1 AND id = $2",
    [versionId, revisionId],
  );
  return result.rows[0] ? mapRevision(result.rows[0]) : null;
}

export async function listStyles(): Promise<CvStyle[]> {
  await ensureDatabase();
  const result = await getPool().query(
    `SELECT * FROM cv_styles
     ORDER BY is_default DESC, updated_at DESC`,
  );
  return result.rows.map(mapStyle);
}

export async function getDefaultStyle(): Promise<CvStyle> {
  await ensureDatabase();
  const result = await getPool().query(
    "SELECT * FROM cv_styles WHERE is_default = TRUE LIMIT 1",
  );
  if (!result.rows[0]) {
    throw new Error("Default style is missing.");
  }
  return mapStyle(result.rows[0]);
}

export async function getStyleById(id: string): Promise<CvStyle | null> {
  await ensureDatabase();
  const result = await getPool().query("SELECT * FROM cv_styles WHERE id = $1", [
    id,
  ]);
  return result.rows[0] ? mapStyle(result.rows[0]) : null;
}

export async function getStyleForVersion(version: CvVersion): Promise<CvStyle> {
  const style = await getStyleById(version.styleId);
  return style ?? getDefaultStyle();
}

export async function createStyle(input: {
  label: string;
  sourceId?: string;
}): Promise<CvStyle> {
  await ensureDatabase();
  const source = input.sourceId
    ? await getStyleById(input.sourceId)
    : await getDefaultStyle();
  if (!source) {
    throw new Error("Source style not found.");
  }

  const result = await getPool().query(
    `INSERT INTO cv_styles (id, label, is_default, site_css, pdf_css)
     VALUES ($1, $2, FALSE, $3, $4)
     RETURNING *`,
    [crypto.randomUUID(), input.label, source.siteCss, source.pdfCss],
  );
  const style = mapStyle(result.rows[0]);
  await insertStyleRevision({
    styleId: style.id,
    label: style.label,
    siteCss: style.siteCss,
    pdfCss: style.pdfCss,
    note: "Created",
  });
  return style;
}

export async function updateStyle(
  id: string,
  input: {
    label?: string;
    siteCss: string;
    pdfCss: string;
    note?: string;
  },
): Promise<CvStyle> {
  await ensureDatabase();
  const current = await getStyleById(id);
  if (!current) {
    throw new Error("Style not found.");
  }

  const result = await getPool().query(
    `UPDATE cv_styles
     SET label = $2, site_css = $3, pdf_css = $4, updated_at = now()
     WHERE id = $1
     RETURNING *`,
    [id, input.label ?? current.label, input.siteCss, input.pdfCss],
  );
  const style = mapStyle(result.rows[0]);
  await insertStyleRevision({
    styleId: style.id,
    label: style.label,
    siteCss: style.siteCss,
    pdfCss: style.pdfCss,
    note: input.note ?? "Saved",
  });
  return style;
}

export async function deleteStyle(id: string): Promise<void> {
  await ensureDatabase();
  const current = await getStyleById(id);
  if (!current) {
    throw new Error("Style not found.");
  }
  if (current.isDefault) {
    throw new Error("The default style cannot be deleted.");
  }

  const usage = await getPool().query<{ count: string }>(
    "SELECT COUNT(*)::text AS count FROM cv_versions WHERE style_id = $1",
    [id],
  );
  if (Number(usage.rows[0]?.count ?? 0) > 0) {
    throw new Error("This style is still used by a CV version.");
  }

  await getPool().query("DELETE FROM cv_styles WHERE id = $1", [id]);
}

export async function listStyleRevisions(
  styleId: string,
): Promise<CvStyleRevision[]> {
  await ensureDatabase();
  const result = await getPool().query(
    `SELECT * FROM cv_style_revisions
     WHERE style_id = $1
     ORDER BY created_at DESC`,
    [styleId],
  );
  return result.rows.map(mapStyleRevision);
}

export async function getStyleRevisionById(
  styleId: string,
  revisionId: string,
): Promise<CvStyleRevision | null> {
  await ensureDatabase();
  const result = await getPool().query(
    "SELECT * FROM cv_style_revisions WHERE style_id = $1 AND id = $2",
    [styleId, revisionId],
  );
  return result.rows[0] ? mapStyleRevision(result.rows[0]) : null;
}
