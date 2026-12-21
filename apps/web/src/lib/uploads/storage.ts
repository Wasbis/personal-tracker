// Image storage for visit photos. Files live under UPLOADS_DIR (never committed, backed up with rsync, docs/10).
// The row in `attachment` is the source of truth. The file name is the content hash, so it never leaks the original name.
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { and, eq, isNull } from "drizzle-orm";
import { attachment } from "@/lib/db/schema";
import type { Db } from "@/lib/db/types";
import { PlaceError } from "@/lib/places/errors";
import { MAX_IMAGE_BYTES, MAX_VISIT_IMAGES } from "./limits";

export { MAX_IMAGE_BYTES, MAX_VISIT_IMAGES };

type ImageKind = { mime: string; ext: string };

/** Detects the real format from the first bytes. The mime type sent by the browser is not trusted. */
export function sniffImage(bytes: Uint8Array): ImageKind | null {
  const startsWith = (...sig: number[]) => sig.every((b, i) => bytes[i] === b);
  if (startsWith(0xff, 0xd8, 0xff)) return { mime: "image/jpeg", ext: "jpg" };
  if (startsWith(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return { mime: "image/png", ext: "png" };
  const riff = startsWith(0x52, 0x49, 0x46, 0x46) && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50;
  return riff ? { mime: "image/webp", ext: "webp" } : null;
}

export function uploadsDir(): string {
  return process.env.UPLOADS_DIR || path.resolve(/*turbopackIgnore: true*/ process.cwd(), "../../uploads");
}

/** Stores one image and returns the attachment id. The row stays unowned until a visit claims it. */
export async function saveImage(db: Db, bytes: Uint8Array): Promise<string> {
  if (bytes.byteLength > MAX_IMAGE_BYTES) throw new PlaceError("IMAGE_TOO_LARGE");
  const kind = sniffImage(bytes);
  if (!kind) throw new PlaceError("INVALID_IMAGE");

  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const relative = path.posix.join(sha256.slice(0, 2), `${sha256}.${kind.ext}`);
  const target = path.join(/*turbopackIgnore: true*/ uploadsDir(), relative);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, bytes);

  const [row] = await db
    .insert(attachment)
    .values({ storagePath: relative, mime: kind.mime, sha256, sizeBytes: bytes.byteLength })
    .returning({ id: attachment.id });
  return row.id;
}

/** Reads a stored image, or null when it is unknown or deleted. */
export async function readImage(db: Db, id: string): Promise<{ bytes: Buffer; mime: string } | null> {
  const [row] = await db
    .select({ storagePath: attachment.storagePath, mime: attachment.mime })
    .from(attachment)
    .where(and(eq(attachment.id, id), isNull(attachment.deletedAt)));
  if (!row) return null;
  const root = path.resolve(uploadsDir());
  const file = path.resolve(/*turbopackIgnore: true*/ root, row.storagePath);
  if (!file.startsWith(root + path.sep)) return null; // defensive: a stored path must never leave the uploads folder
  try {
    return { bytes: await readFile(/*turbopackIgnore: true*/ file), mime: row.mime };
  } catch {
    return null;
  }
}
