import path from "node:path";

export const projectRoot = process.cwd();
export const dataDirectory = path.join(projectRoot, "data");
export const uploadsDirectory = path.join(dataDirectory, "uploads");
export const generatedDirectory = path.join(dataDirectory, "generated");
export const cacheDirectory = path.join(dataDirectory, "cache");
export const canonicalCachePath = path.join(cacheDirectory, "canonical.html");

export function versionStorageKey(version: {
  isCanonical: boolean;
  slug: string | null;
}): string {
  return version.isCanonical ? "canonical" : (version.slug ?? "canonical");
}

export function generatedVersionDirectory(version: {
  isCanonical: boolean;
  slug: string | null;
}): string {
  return path.join(generatedDirectory, versionStorageKey(version));
}
