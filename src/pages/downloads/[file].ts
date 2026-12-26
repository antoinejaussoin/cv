import type { APIRoute } from "astro";
import path from "node:path";
import { getCanonicalVersion } from "../../lib/db";
import { fileResponse, safeFileName } from "../../lib/files";
import { generatedVersionDirectory } from "../../lib/paths";

export const GET: APIRoute = async ({ params }) => {
  const fileName = safeFileName(params.file ?? "");
  if (!fileName) {
    return new Response("Not found", { status: 404 });
  }

  const version = await getCanonicalVersion();
  return fileResponse(
    path.join(generatedVersionDirectory(version), fileName),
    fileName,
  );
};
