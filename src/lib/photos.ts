import "server-only";
import sharp from "sharp";
import { db } from "./db";
import { getStorage } from "./storage";

export const MAX_PHOTOS_PER_ENTRY = 3;
export const MAX_UPLOAD_BYTES = 12 * 1024 * 1024;
const FULL = 1600;
const THUMB = 400;

export type ProcessedImage = { full: Buffer; thumb: Buffer; width: number; height: number };

// Пересохраняем снимок: поворот по EXIF, уменьшение, JPEG без метаданных
// (геолокация и модель телефона не сохраняются).
export async function processImage(input: Buffer): Promise<ProcessedImage | null> {
  try {
    const img = sharp(input, { failOn: "error", limitInputPixels: 50_000_000 }).rotate();
    const meta = await img.metadata();
    if (!meta.width || !meta.height) return null;
    const { data: full, info } = await img
      .clone()
      .resize({ width: FULL, height: FULL, fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer({ resolveWithObject: true });
    const thumb = await img
      .clone()
      .resize({ width: THUMB, height: THUMB, fit: "cover" })
      .jpeg({ quality: 75, mozjpeg: true })
      .toBuffer();
    return { full, thumb, width: info.width, height: info.height };
  } catch {
    return null;
  }
}

export const fullKey = (storageKey: string) => `${storageKey}.jpg`;
export const thumbKey = (storageKey: string) => `${storageKey}_t.jpg`;

export async function savePhoto(entry: { id: string; childId: string }, input: Buffer) {
  const image = await processImage(input);
  if (!image) return null;
  const photo = await db.photo.create({
    data: { entryId: entry.id, childId: entry.childId, storageKey: "pending", width: image.width, height: image.height, bytes: image.full.length },
  });
  const storageKey = `photos/${entry.childId}/${photo.id}`;
  const storage = getStorage();
  try {
    await storage.put(fullKey(storageKey), image.full, "image/jpeg");
    await storage.put(thumbKey(storageKey), image.thumb, "image/jpeg");
  } catch (e) {
    await db.photo.delete({ where: { id: photo.id } });
    throw e;
  }
  return db.photo.update({ where: { id: photo.id }, data: { storageKey } });
}

// Удаление: сначала скрываем в базе, затем убираем файлы.
export async function removePhoto(photoId: string) {
  const p = await db.photo.update({ where: { id: photoId }, data: { deletedAt: new Date() } });
  const storage = getStorage();
  await Promise.all([storage.remove(fullKey(p.storageKey)), storage.remove(thumbKey(p.storageKey))]);
}

export async function readPhoto(storageKey: string, size: "full" | "thumb") {
  return getStorage().get(size === "full" ? fullKey(storageKey) : thumbKey(storageKey));
}
