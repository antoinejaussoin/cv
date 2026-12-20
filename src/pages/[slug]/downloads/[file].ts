import type { APIRoute } from "astro";
import path from "node:path";
import { loadPublicVersion } from "../../../lib/cv";
import { fileResponse, safeFileName } from "../../../lib/files";
import { generatedVersionDirectory } from "../../../lib/paths";

export const GET: APIRoute = async ({ params }) => {
  const slug = params.slug ?? "";
  const fileName = safeFileName(params.file ?? "");
  if (!fileName) {
    return new Response("Not found", { status: 404 });
  }

  const version = await loadPublicVersion(slug);
  if (!version || version.isCanonical) {
    return new Response("Not found", { status: 404 });
  }

  return fileResponse(
    path.join(generatedVersionDirectory(version), fileName),
    fileName,
  );
};
