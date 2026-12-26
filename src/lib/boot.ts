import { access } from "node:fs/promises";
import path from "node:path";
import { downloadFileName } from "./cv";
import { getCanonicalVersion, listVersions, ensureDatabase } from "./db";
import { generateDownloads } from "./generate";
import { generatedVersionDirectory } from "./paths";
import { prerenderCanonical, readCanonicalCache } from "./prerender";

let bootPromise: Promise<void> | undefined;

async function downloadsExist(version: Awaited<ReturnType<typeof getCanonicalVersion>>) {
  const directory = generatedVersionDirectory(version);
  const files = [
    downloadFileName(version.data, "pdf"),
    downloadFileName(version.data, "pdf", "long"),
    downloadFileName(version.data, "rtf"),
    downloadFileName(version.data, "rtf", "long"),
  ];

  try {
    await Promise.all(files.map((file) => access(path.join(directory, file))));
    return true;
  } catch {
    return false;
  }
}

export async function ensureAppReady(): Promise<void> {
  if (!bootPromise) {
    bootPromise = (async () => {
      await ensureDatabase();
      const versions = await listVersions();
      for (const version of versions) {
        if (!(await downloadsExist(version))) {
          try {
            await generateDownloads(version);
          } catch (error) {
            console.error("Failed to generate downloads during boot", error);
          }
        }
      }

      if (!(await readCanonicalCache())) {
        try {
          await prerenderCanonical();
        } catch (error) {
          console.error("Failed to prerender canonical CV during boot", error);
        }
      }
    })().catch((error) => {
      bootPromise = undefined;
      throw error;
    });
  }

  await bootPromise;
}
