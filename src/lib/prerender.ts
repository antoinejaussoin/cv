import { mkdir, readFile, writeFile } from "node:fs/promises";
import { getServerOrigin, getSessionSecret } from "./env";
import { cacheDirectory, canonicalCachePath } from "./paths";

export const PRERENDER_HEADER = "x-cv-prerender";

export function prerenderToken(): string {
  return getSessionSecret();
}

export async function readCanonicalCache(): Promise<string | null> {
  try {
    return await readFile(canonicalCachePath, "utf8");
  } catch {
    return null;
  }
}

export async function writeCanonicalCache(html: string): Promise<void> {
  await mkdir(cacheDirectory, { recursive: true });
  await writeFile(canonicalCachePath, html, "utf8");
}

export async function prerenderCanonical(
  origin = getServerOrigin(),
): Promise<void> {
  const response = await fetch(`${origin}/`, {
    headers: {
      [PRERENDER_HEADER]: prerenderToken(),
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to prerender canonical CV (${response.status}).`);
  }

  await writeCanonicalCache(await response.text());
}
