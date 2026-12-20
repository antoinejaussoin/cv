import pg from "pg";
import seedCv from "../data/seed";
import type { Cv, CvVersion } from "../types";
import { getDatabaseUrl } from "./env";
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

function mapVersion(row: {
  id: string;
  slug: string | null;
  is_canonical: boolean;
  label: string;
  data: unknown;
  created_at: Date;
  updated_at: Date;
}): CvVersion {
  return {
    id: row.id,
    slug: row.slug,
    isCanonical: row.is_canonical,
    label: row.label,
    data: parseCv(row.data),
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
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
}

async function seedIfEmpty(): Promise<void> {
  const result = await getPool().query<{ count: string }>(
    "SELECT COUNT(*)::text AS count FROM cv_versions",
  );

  if (Number(result.rows[0]?.count ?? 0) > 0) {
    return;
  }

  await getPool().query(
    `INSERT INTO cv_versions (id, slug, is_canonical, label, data)
     VALUES ($1, NULL, TRUE, $2, $3::jsonb)`,
    [crypto.randomUUID(), "Canonical", JSON.stringify(parseCv(seedCv))],
  );
}

export async function ensureDatabase(): Promise<void> {
  if (!ready) {
    ready = (async () => {
      await migrate();
      await seedIfEmpty();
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
  return result.rows.map(mapVersion);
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
  return result.rows[0] ? mapVersion(result.rows[0]) : null;
}

export async function getVersionBySlug(slug: string): Promise<CvVersion | null> {
  await ensureDatabase();
  const result = await getPool().query(
    "SELECT * FROM cv_versions WHERE slug = $1",
    [slug],
  );
  return result.rows[0] ? mapVersion(result.rows[0]) : null;
}

export async function createVersion(input: {
  slug: string;
  label: string;
  data: Cv;
}): Promise<CvVersion> {
  await ensureDatabase();
  const id = crypto.randomUUID();
  const result = await getPool().query(
    `INSERT INTO cv_versions (id, slug, is_canonical, label, data)
     VALUES ($1, $2, FALSE, $3, $4::jsonb)
     RETURNING *`,
    [id, input.slug, input.label, JSON.stringify(parseCv(input.data))],
  );
  return mapVersion(result.rows[0]);
}

export async function updateVersion(
  id: string,
  input: { slug?: string | null; label?: string; data: Cv },
): Promise<CvVersion> {
  await ensureDatabase();
  const current = await getVersionById(id);
  if (!current) {
    throw new Error("Version not found.");
  }

  const slug = current.isCanonical ? null : (input.slug ?? current.slug);
  const label = input.label ?? current.label;

  const result = await getPool().query(
    `UPDATE cv_versions
     SET slug = $2, label = $3, data = $4::jsonb, updated_at = now()
     WHERE id = $1
     RETURNING *`,
    [id, slug, label, JSON.stringify(parseCv(input.data))],
  );
  return mapVersion(result.rows[0]);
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
