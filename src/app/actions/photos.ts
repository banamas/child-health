"use server";

import { refresh } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { MAX_PHOTOS_PER_ENTRY, MAX_UPLOAD_BYTES, removePhoto, savePhoto } from "@/lib/photos";

export type PhotoResult = { ok: true } | { ok: false; error: "auth" | "too_many" | "too_big" | "bad_image" };

async function entryForUser(entryId: string) {
  const user = await getCurrentUser();
  if (!user) return null;
  return db.entry.findFirst({
    where: { id: entryId, deletedAt: null, child: { members: { some: { userId: user.id } } } },
    include: { _count: { select: { photos: { where: { deletedAt: null } } } } },
  });
}

export async function addPhoto(entryId: string, form: FormData): Promise<PhotoResult> {
  const entry = await entryForUser(entryId);
  if (!entry) return { ok: false, error: "auth" };
  if (entry._count.photos >= MAX_PHOTOS_PER_ENTRY) return { ok: false, error: "too_many" };
  const file = form.get("photo");
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "bad_image" };
  if (file.size > MAX_UPLOAD_BYTES) return { ok: false, error: "too_big" };
  const saved = await savePhoto(entry, Buffer.from(await file.arrayBuffer()));
  if (!saved) return { ok: false, error: "bad_image" };
  refresh();
  return { ok: true };
}

export async function deletePhoto(photoId: string): Promise<PhotoResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "auth" };
  const photo = await db.photo.findFirst({
    where: { id: photoId, deletedAt: null, child: { members: { some: { userId: user.id } } } },
  });
  if (!photo) return { ok: false, error: "auth" };
  await removePhoto(photo.id);
  refresh();
  return { ok: true };
}
