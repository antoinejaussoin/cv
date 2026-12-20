import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";

const mimeTypes: Record<string, string> = {
  ".pdf": "application/pdf",
  ".rtf": "application/rtf",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
};

export async function fileResponse(
  filePath: string,
  downloadName?: string,
): Promise<Response> {
  try {
    const fileStats = await stat(filePath);
    if (!fileStats.isFile()) {
      return new Response("Not found", { status: 404 });
    }
  } catch {
    return new Response("Not found", { status: 404 });
  }

  const stream = createReadStream(filePath);
  const headers = new Headers({
    "Content-Type": mimeTypes[path.extname(filePath)] ?? "application/octet-stream",
    "Cache-Control": "no-store",
  });

  if (downloadName) {
    headers.set("Content-Disposition", `attachment; filename="${downloadName}"`);
  }

  return new Response(Readable.toWeb(stream) as ReadableStream, { headers });
}

export function safeFileName(value: string): string | null {
  if (!value || value.includes("..") || value.includes("/") || value.includes("\\")) {
    return null;
  }
  return value;
}
