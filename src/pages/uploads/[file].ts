import type { APIRoute } from "astro";
import path from "node:path";
import { fileResponse, safeFileName } from "../../lib/files";
import { uploadsDirectory } from "../../lib/paths";

export const GET: APIRoute = async ({ params }) => {
  const fileName = safeFileName(params.file ?? "");
  if (!fileName) {
    return new Response("Not found", { status: 404 });
  }

  return fileResponse(path.join(uploadsDirectory, fileName));
};
