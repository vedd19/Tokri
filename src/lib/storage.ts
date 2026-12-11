/**
 * Image uploads (menu photos, logos).
 * - Online (Vercel Blob connected: BLOB_STORE_ID or BLOB_READ_WRITE_TOKEN): stored in Vercel Blob, served from its https URL.
 * - Local: saved on this computer in ./data/uploads and served from /uploads/...
 * The rest of the app only stores the returned URL, so the storage can change without touching anything else.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { put } from "@vercel/blob";
import path from "node:path";
import { shortCode } from "@/lib/ids";

export const MAX_UPLOAD_BYTES = 3 * 1024 * 1024;
const ROOT = path.join(process.cwd(), "data", "uploads");

function sniff(buf: Buffer): { ext: string; type: string } | null {
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { ext: "jpg", type: "image/jpeg" };
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
    return { ext: "png", type: "image/png" };
  if (buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP")
    return { ext: "webp", type: "image/webp" };
  return null;
}

export async function saveImage(storeId: string, file: File): Promise<string> {
  if (file.size > MAX_UPLOAD_BYTES) throw new Error("Image is larger than 3 MB. Please use a smaller photo.");
  const buf = Buffer.from(await file.arrayBuffer());
  const kind = sniff(buf); // check the real bytes, not the file name
  if (!kind) throw new Error("Please upload a JPG, PNG or WebP image.");
  const name = `${Date.now().toString(36)}-${shortCode(10)}.${kind.ext}`;
  if (process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID) {
    const blob = await put(`menu/${storeId}/${name}`, buf, { access: "public", contentType: kind.type });
    return blob.url;
  }
  if (process.env.VERCEL) throw new Error("Photo storage isn't set up yet. Connect Vercel Blob to this project.");
  const dir = path.join(ROOT, storeId);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, name), buf);
  return `/uploads/${storeId}/${name}`;
}

const TYPES: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

export async function readImage(segments: string[]): Promise<{ body: Buffer; type: string } | null> {
  if (segments.length !== 2) return null;
  const [storeId, name] = segments;
  if (!/^[0-9a-f-]{36}$/i.test(storeId) || !/^[a-z0-9-]+\.(jpg|png|webp)$/.test(name)) return null;
  try {
    const body = await readFile(path.join(ROOT, storeId, name));
    return { body, type: TYPES[name.split(".").pop()!] };
  } catch {
    return null;
  }
}
