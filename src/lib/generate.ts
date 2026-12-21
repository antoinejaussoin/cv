import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { CvVersion } from "../types";
import { getServerOrigin } from "./env";
import { buildPdfs } from "./pdf";
import { generatedVersionDirectory } from "./paths";
import { buildRtf } from "./rtf";

export interface GenerateResult {
  warnings: string[];
}

export async function generateDownloads(
  version: CvVersion,
  origin = getServerOrigin(),
): Promise<GenerateResult> {
  const outputDirectory = generatedVersionDirectory(version);
  await mkdir(outputDirectory, { recursive: true });

  const warnings: string[] = [];
  const shortRtf = buildRtf(version.data, "short");
  const longRtf = buildRtf(version.data, "long");

  await Promise.all([
    writeFile(path.join(outputDirectory, shortRtf.fileName), shortRtf.content, "utf8"),
    writeFile(path.join(outputDirectory, longRtf.fileName), longRtf.content, "utf8"),
  ]);

  const pdfs = await buildPdfs(
    version.data,
    origin,
    version.isCanonical ? null : version.slug,
  );

  await Promise.all([
    writeFile(path.join(outputDirectory, pdfs.short.fileName), pdfs.short.bytes),
    writeFile(path.join(outputDirectory, pdfs.long.fileName), pdfs.long.bytes),
  ]);

  if (pdfs.short.pageCount > 2) {
    warnings.push(
      `Short PDF is ${pdfs.short.pageCount} pages; the print layout is designed for 2 pages.`,
    );
  }

  return { warnings };
}
