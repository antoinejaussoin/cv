import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { imageSize } from "image-size";
import { uploadsDirectory } from "./paths";

const ALLOWED_TYPES = new Map([
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
  ["image/webp", ".webp"],
  ["image/gif", ".gif"],
]);

const MAX_BYTES = 8 * 1024 * 1024;

export async function saveUpload(file: File): Promise<{
  src: string;
  width: number;
  height: number;
}> {
  const extension = ALLOWED_TYPES.get(file.type);
  if (!extension) {
    throw new Error("Upload a JPEG, PNG, WebP, or GIF image.");
  }

  if (file.size > MAX_BYTES) {
    throw new Error("Images must be 8 MB or smaller.");
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  const dimensions = imageSize(bytes);
  if (!dimensions.width || !dimensions.height) {
    throw new Error("Could not read image dimensions.");
  }

  await mkdir(uploadsDirectory, { recursive: true });
  const fileName = `${crypto.randomUUID()}${extension}`;
  await writeFile(path.join(uploadsDirectory, fileName), bytes);

  return {
    src: `/uploads/${fileName}`,
    width: dimensions.width,
    height: dimensions.height,
  };
}
