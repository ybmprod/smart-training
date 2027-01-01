import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { AppError } from "@/infrastructure/security/AppError";

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export type StoredContentType = "image/png" | "image/jpeg" | "image/webp" | "application/pdf";

export interface StoredFileMeta {
  ownerUserId: string;
  purpose: string;
  contentType: StoredContentType;
  size: number;
  createdAt: string;
}

export interface SavedFile {
  fileUrl: string;
  storedName: string;
  contentType: StoredContentType;
  size: number;
}

const STORAGE_DIR = path.resolve(process.cwd(), "storage");
const STORED_NAME_PATTERN = /^[0-9a-f-]{36}\.(png|jpg|jpeg|webp|pdf)$/;
const EXTENSION_BY_TYPE: Record<StoredContentType, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

function detectContentType(buffer: Buffer): StoredContentType | null {
  if (buffer.length >= 5 && buffer.subarray(0, 5).toString("latin1") === "%PDF-") {
    return "application/pdf";
  }
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "image/png";
  }
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("latin1") === "RIFF" &&
    buffer.subarray(8, 12).toString("latin1") === "WEBP"
  ) {
    return "image/webp";
  }
  return null;
}

export function validateUploadBuffer(buffer: Buffer, originalName: string): StoredContentType {
  if (buffer.length === 0) throw new AppError(400, "The selected file is empty.", "UPLOAD_EMPTY");
  if (buffer.length > MAX_UPLOAD_BYTES) {
    throw new AppError(413, "Files must be 5 MB or smaller.", "UPLOAD_TOO_LARGE");
  }
  const extension = path.extname(originalName).toLowerCase().replace(".", "");
  const allowedExtensions: Record<string, StoredContentType> = {
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    webp: "image/webp",
    pdf: "application/pdf",
  };
  const declared = allowedExtensions[extension];
  const actual = detectContentType(buffer);
  if (!declared || !actual || declared !== actual) {
    throw new AppError(400, "Only PNG, JPG, WEBP, or PDF files with matching content are allowed.", "UPLOAD_TYPE");
  }
  return actual;
}

export async function saveUploadedFile(input: {
  buffer: Buffer;
  originalName: string;
  ownerUserId: string;
  purpose: string;
}): Promise<SavedFile> {
  const contentType = validateUploadBuffer(input.buffer, input.originalName);
  const storedName = `${randomUUID()}.${EXTENSION_BY_TYPE[contentType]}`;
  await fs.mkdir(STORAGE_DIR, { recursive: true });
  const meta: StoredFileMeta = {
    ownerUserId: input.ownerUserId,
    purpose: input.purpose,
    contentType,
    size: input.buffer.length,
    createdAt: new Date().toISOString(),
  };
  await fs.writeFile(path.join(STORAGE_DIR, storedName), input.buffer, { flag: "wx" });
  await fs.writeFile(path.join(STORAGE_DIR, `${storedName}.meta.json`), JSON.stringify(meta), {
    encoding: "utf8",
    flag: "wx",
  });
  return {
    fileUrl: `/api/files/${storedName}`,
    storedName,
    contentType,
    size: input.buffer.length,
  };
}

export async function readStoredFile(storedName: string): Promise<{
  buffer: Buffer;
  meta: StoredFileMeta;
} | null> {
  if (!STORED_NAME_PATTERN.test(storedName)) return null;
  try {
    const [buffer, metaText] = await Promise.all([
      fs.readFile(path.join(STORAGE_DIR, storedName)),
      fs.readFile(path.join(STORAGE_DIR, `${storedName}.meta.json`), "utf8"),
    ]);
    const meta = JSON.parse(metaText) as StoredFileMeta;
    if (!meta.contentType || !meta.ownerUserId) return null;
    return { buffer, meta };
  } catch {
    return null;
  }
}
