import { getCanonicalVersion, listVersionsByStyle } from "./db";
import { getServerOrigin } from "./env";
import { generateDownloads } from "./generate";
import { prerenderCanonical } from "./prerender";

export async function regenerateStyleDependents(
  styleId: string,
  origin = getServerOrigin(),
): Promise<string[]> {
  const warnings: string[] = [];
  const versions = await listVersionsByStyle(styleId);
  const canonical = await getCanonicalVersion();

  for (const version of versions) {
    const generated = await generateDownloads(version, origin);
    warnings.push(...generated.warnings);
  }

  if (canonical.styleId === styleId) {
    await prerenderCanonical(origin);
  }

  return warnings;
}

