import { randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { eq } from "drizzle-orm";
import { config } from "./config";
import { db } from "./db";
import { chatFiles } from "./schema";

const MAX_SIZE = 5 * 1024 * 1024;

type ImageType = { mime: string; ext: string };

export function detectImage(buffer: Buffer): ImageType | null {
  if (buffer.length >= 4 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    return { mime: "image/png", ext: "png" };
  }
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: "image/jpeg", ext: "jpg" };
  }
  if (buffer.length >= 4 && buffer.toString("ascii", 0, 4) === "GIF8") {
    return { mime: "image/gif", ext: "gif" };
  }
  if (
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return { mime: "image/webp", ext: "webp" };
  }
  return null;
}

export async function saveChatFile(userId: string, name: string, buffer: Buffer) {
  const type = detectImage(buffer);
  if (!type) throw new Error("unsupported image type");
  if (buffer.length > MAX_SIZE) throw new Error("file too large");

  const dir = path.resolve(process.cwd(), config.UPLOAD_DIR);
  await mkdir(dir, { recursive: true });

  const filename = `${randomBytes(16).toString("hex")}.${type.ext}`;
  const filePath = path.join(dir, filename);
  await writeFile(filePath, buffer);

  const [row] = await db
    .insert(chatFiles)
    .values({ userId, name, mime: type.mime, size: buffer.length, path: filePath })
    .returning();
  return row;
}

export async function getChatFile(userId: string, id: string) {
  const rows = await db.select().from(chatFiles).where(eq(chatFiles.id, id)).limit(1);
  const row = rows[0];
  if (!row || row.userId !== userId) return null;
  return row;
}

export async function readChatFile(row: { path: string }) {
  return readFile(row.path);
}

export function toDataUrl(row: { mime: string }, buffer: Buffer) {
  return `data:${row.mime};base64,${buffer.toString("base64")}`;
}