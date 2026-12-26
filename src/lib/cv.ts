import type { Cv, CvVersion, DownloadVariant } from "./cv-types";
import { getCanonicalVersion, getVersionBySlug } from "./db";
import { RESERVED_SLUGS } from "./slug";

export type { DownloadVariant };

export function downloadFileName(
  cvData: Cv,
  extension: "pdf" | "rtf",
  variant: DownloadVariant = "short",
): string {
  const base = `${cvData.name.trim().replace(/\s+/g, "_")}_CV`;
  const stem = variant === "long" ? `${base}_Long` : base;
  return `${stem}.${extension}`;
}

export function downloadBaseName(
  name: string,
  variant: DownloadVariant = "short",
): string {
  const base = `${name.trim().replace(/\s+/g, "_")}_CV`;
  return variant === "long" ? `${base}_Long` : base;
}

export function publicCvPath(version: Pick<CvVersion, "isCanonical" | "slug">): string {
  return version.isCanonical || !version.slug ? "/" : `/${version.slug}`;
}

export function downloadPath(
  version: Pick<CvVersion, "isCanonical" | "slug">,
  fileName: string,
): string {
  if (version.isCanonical || !version.slug) {
    return `/downloads/${fileName}`;
  }
  return `/${version.slug}/downloads/${fileName}`;
}

export async function loadPublicVersion(
  slug?: string,
): Promise<CvVersion | null> {
  if (!slug) {
    return getCanonicalVersion();
  }

  if (RESERVED_SLUGS.has(slug)) {
    return null;
  }

  return getVersionBySlug(slug);
}

export function isDefaultSectionLayout(cv: Cv): boolean {
  const visible = cv.sections.filter((section) => section.visible).map((s) => s.id);
  return (
    visible.join(",") === "profile,work,skills,education" &&
    cv.sections.find((section) => section.id === "projects")?.visible === false
  );
}
