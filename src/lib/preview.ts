import type { Cv, CvStyle, CvVersion } from "../types";
import { getCanonicalVersion, getStyleById, getStyleForVersion, getVersionById } from "./db";
import { getSessionSecret } from "./env";
import { parseCv, safeParseCv } from "./validate";

export const PREVIEW_HEADER = "x-cv-preview";
const DRAFT_TTL_MS = 1000 * 60 * 60 * 2;

export interface PreviewDraft {
  key: string;
  cv: Cv;
  siteCss: string;
  pdfCss: string;
  updatedAt: number;
}

const drafts = new Map<string, PreviewDraft>();

export function previewToken(): string {
  return getSessionSecret();
}

export function isPreviewRequest(request: Request): boolean {
  return request.headers.get(PREVIEW_HEADER) === previewToken();
}

function pruneDrafts(): void {
  const cutoff = Date.now() - DRAFT_TTL_MS;
  for (const [key, draft] of drafts) {
    if (draft.updatedAt < cutoff) {
      drafts.delete(key);
    }
  }
}

export function savePreviewDraft(input: {
  key: string;
  cv: unknown;
  siteCss: string;
  pdfCss: string;
}): PreviewDraft {
  const parsed = safeParseCv(input.cv);
  if (!parsed.ok) {
    throw new Error(parsed.error);
  }

  pruneDrafts();
  const draft: PreviewDraft = {
    key: input.key,
    cv: parsed.data,
    siteCss: input.siteCss,
    pdfCss: input.pdfCss,
    updatedAt: Date.now(),
  };
  drafts.set(input.key, draft);
  return draft;
}

export function getPreviewDraft(key: string): PreviewDraft | null {
  pruneDrafts();
  return drafts.get(key) ?? null;
}

function previewVersion(cv: Cv, styleId: string): CvVersion {
  const now = new Date().toISOString();
  return {
    id: "preview",
    slug: null,
    isCanonical: true,
    label: "Preview",
    data: parseCv(cv),
    styleId,
    createdAt: now,
    updatedAt: now,
  };
}

function previewStyle(siteCss: string, pdfCss: string): CvStyle {
  const now = new Date().toISOString();
  return {
    id: "preview",
    label: "Preview",
    isDefault: false,
    siteCss,
    pdfCss,
    createdAt: now,
    updatedAt: now,
  };
}

export async function resolvePreview(url: URL): Promise<{
  version: CvVersion;
  style: CvStyle;
} | null> {
  const key = url.searchParams.get("key")?.trim();
  if (key) {
    const draft = getPreviewDraft(key);
    if (draft) {
      return {
        version: previewVersion(draft.cv, "preview"),
        style: previewStyle(draft.siteCss, draft.pdfCss),
      };
    }
  }

  const versionId = url.searchParams.get("versionId")?.trim();
  const styleId = url.searchParams.get("styleId")?.trim();
  const version = versionId
    ? await getVersionById(versionId)
    : await getCanonicalVersion();
  if (!version) {
    return null;
  }

  const style = styleId
    ? ((await getStyleById(styleId)) ?? (await getStyleForVersion(version)))
    : await getStyleForVersion(version);

  return { version, style };
}
