import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const dir = mkdtempSync(path.join(tmpdir(), "photos-"));
process.env.STORAGE = "disk";
process.env.STORAGE_DIR = dir;

const { db } = await import("@/lib/db");
const { processImage, readPhoto, removePhoto, savePhoto } = await import("@/lib/photos");
const { assertSafeKey, diskStorage, s3Storage } = await import("@/lib/storage");

// Снимок 300×200 с EXIF: поворот на 90° и «секретная» подпись.
async function phonePhoto() {
  return sharp({ create: { width: 300, height: 200, channels: 3, background: "#c33" } })
    .jpeg()
    .withMetadata({ orientation: 6 })
    .withExifMerge({ IFD0: { ImageDescription: "secret-gps-like-data", Make: "Phone" } })
    .toBuffer();
}

describe("image processing", () => {
  it("removes metadata and applies rotation", async () => {
    const input = await phonePhoto();
    expect((await sharp(input).metadata()).orientation).toBe(6);
    expect(input.includes(Buffer.from("secret-gps-like-data"))).toBe(true);
    const out = await processImage(input);
    expect(out).not.toBeNull();
    const meta = await sharp(out!.full).metadata();
    expect(meta.exif).toBeUndefined();
    expect(out!.full.includes(Buffer.from("secret-gps-like-data"))).toBe(false);
    // Повёрнут: был 300×200, стал 200×300.
    expect([out!.width, out!.height]).toEqual([200, 300]);
    expect((await sharp(out!.thumb).metadata()).width).toBe(400);
  });

  it("shrinks large photos to 1600 px", async () => {
    const big = await sharp({ create: { width: 4000, height: 3000, channels: 3, background: "#39f" } }).jpeg().toBuffer();
    const out = await processImage(big);
    expect(Math.max(out!.width, out!.height)).toBe(1600);
  });

  it("rejects files that are not images", async () => {
    expect(await processImage(Buffer.from("<script>alert(1)</script>"))).toBeNull();
  });
});

describe("storage keys", () => {
  it("refuses paths that leave the folder", () => {
    expect(() => assertSafeKey("../etc/passwd")).toThrow();
    expect(() => assertSafeKey("/abs")).toThrow();
    expect(() => assertSafeKey("photos/a/../../x")).toThrow();
    expect(() => assertSafeKey("photos/ck1/ph1_t.jpg")).not.toThrow();
  });

  it("disk storage returns null for a missing file", async () => {
    expect(await diskStorage(dir).get("photos/none.jpg")).toBeNull();
  });
});

describe("photo lifecycle", () => {
  let entry: { id: string; childId: string };
  beforeAll(async () => {
    await db.user.deleteMany({ where: { phone: "+77010000077" } });
    const user = await db.user.create({ data: { phone: "+77010000077" } });
    const child = await db.child.create({ data: { name: "Фото", birthDate: new Date("2025-01-01"), members: { create: { userId: user.id } } } });
    entry = await db.entry.create({ data: { childId: child.id, authorId: user.id, type: "STOOL", at: new Date(), data: { kind: "mushy" } } });
  });
  afterAll(async () => {
    await db.child.deleteMany({ where: { name: "Фото" } });
    await db.user.deleteMany({ where: { phone: "+77010000077" } });
    await db.$disconnect();
  });

  it("saves full and thumbnail, then removes both", async () => {
    const photo = await savePhoto(entry, await phonePhoto());
    expect(photo?.storageKey).toBe(`photos/${entry.childId}/${photo?.id}`);
    expect(await readPhoto(photo!.storageKey, "full")).not.toBeNull();
    expect(await readPhoto(photo!.storageKey, "thumb")).not.toBeNull();
    await removePhoto(photo!.id);
    expect(await readPhoto(photo!.storageKey, "full")).toBeNull();
    expect((await db.photo.findUniqueOrThrow({ where: { id: photo!.id } })).deletedAt).not.toBeNull();
  });

  it("does not create a record for a broken file", async () => {
    expect(await savePhoto(entry, Buffer.from("nope"))).toBeNull();
    expect(await db.photo.count({ where: { entryId: entry.id, deletedAt: null } })).toBe(0);
  });
});

// S3-совместимое хранилище (MinIO). Запускается, если задан S3_TEST_ENDPOINT.
describe.skipIf(!process.env.S3_TEST_ENDPOINT)("S3 storage", () => {
  it("puts, gets and removes an object", async () => {
    const s3 = s3Storage({
      endpoint: process.env.S3_TEST_ENDPOINT,
      region: "kz",
      bucket: process.env.S3_TEST_BUCKET ?? "test",
      accessKeyId: process.env.S3_TEST_KEY ?? "minioadmin",
      secretAccessKey: process.env.S3_TEST_SECRET ?? "minioadmin",
    });
    await s3.put("photos/t/1.jpg", Buffer.from("abc"), "image/jpeg");
    expect((await s3.get("photos/t/1.jpg"))?.toString()).toBe("abc");
    await s3.remove("photos/t/1.jpg");
    expect(await s3.get("photos/t/1.jpg")).toBeNull();
  });
});
