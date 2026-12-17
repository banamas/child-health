"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { findChildForUser, getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { entryInput, toDbFields } from "@/lib/entries";
import { atLocal, isDayKey } from "@/lib/time";

export type ActionResult = { ok: true; id?: string } | { ok: false; error: "auth" | "invalid" | "not_found" };

async function access(childId: string) {
  const user = await getCurrentUser();
  if (!user) return null;
  const child = await findChildForUser(user.id, childId);
  return child ? { user, child } : null;
}

// Запись, доступная пользователю (через ребёнка).
async function ownedEntry(entryId: string) {
  const user = await getCurrentUser();
  if (!user) return null;
  return db.entry.findFirst({ where: { id: entryId, child: { members: { some: { userId: user.id } } } } });
}

// Новая запись «сейчас». Одно касание: сервер ставит текущее время.
export async function addEntry(childId: string, input: unknown): Promise<ActionResult> {
  const a = await access(childId);
  if (!a) return { ok: false, error: "auth" };
  const parsed = entryInput.safeParse(input);
  if (!parsed.success || parsed.data.type === "SLEEP") return { ok: false, error: "invalid" };
  const entry = await db.entry.create({
    data: { ...toDbFields(parsed.data), childId, authorId: a.user.id, at: new Date() },
  });
  refresh();
  return { ok: true, id: entry.id };
}

// Уснул: открытая запись сна. Если сон уже идёт, вторую не создаём.
export async function startSleep(childId: string): Promise<ActionResult> {
  const a = await access(childId);
  if (!a) return { ok: false, error: "auth" };
  const open = await db.entry.findFirst({ where: { childId, type: "SLEEP", endAt: null, deletedAt: null } });
  if (open) return { ok: true, id: open.id };
  const entry = await db.entry.create({ data: { childId, authorId: a.user.id, type: "SLEEP", at: new Date() } });
  refresh();
  return { ok: true, id: entry.id };
}

export async function endSleep(childId: string): Promise<ActionResult> {
  const a = await access(childId);
  if (!a) return { ok: false, error: "auth" };
  const open = await db.entry.findFirst({ where: { childId, type: "SLEEP", endAt: null, deletedAt: null }, orderBy: { at: "desc" } });
  if (!open) return { ok: false, error: "not_found" };
  await db.entry.update({ where: { id: open.id }, data: { endAt: new Date() } });
  refresh();
  return { ok: true, id: open.id };
}

// Отменить конец сна (кнопка «Отменить» после «Конец сна»).
export async function reopenSleep(entryId: string): Promise<ActionResult> {
  const e = await ownedEntry(entryId);
  if (!e || e.type !== "SLEEP") return { ok: false, error: "not_found" };
  await db.entry.update({ where: { id: e.id }, data: { endAt: null } });
  refresh();
  return { ok: true, id: e.id };
}

const editInput = z.object({
  day: z.string().refine(isDayKey),
  time: z.string(),
  endTime: z.string().optional(),
  note: z.string().trim().max(500).optional(),
});

// Правка: время и комментарий. Остальное проще удалить и записать заново.
export async function updateEntry(entryId: string, input: unknown): Promise<ActionResult> {
  const e = await ownedEntry(entryId);
  if (!e) return { ok: false, error: "not_found" };
  const parsed = editInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const at = atLocal(parsed.data.day, parsed.data.time);
  if (!at || at.getTime() > Date.now() + 5 * 60_000) return { ok: false, error: "invalid" };
  let endAt = e.endAt;
  if (e.type === "SLEEP" && parsed.data.endTime) {
    endAt = atLocal(parsed.data.day, parsed.data.endTime);
    // Сон через полночь: конец раньше начала значит «на следующий день».
    if (endAt && endAt <= at) endAt = new Date(endAt.getTime() + 24 * 60 * 60_000);
    if (!endAt) return { ok: false, error: "invalid" };
  }
  if (e.type === "OTHER" && !parsed.data.note) return { ok: false, error: "invalid" };
  await db.entry.update({ where: { id: e.id }, data: { at, endAt, note: parsed.data.note || null } });
  refresh();
  return { ok: true, id: e.id };
}

export async function deleteEntry(entryId: string): Promise<ActionResult> {
  const e = await ownedEntry(entryId);
  if (!e) return { ok: false, error: "not_found" };
  await db.entry.update({ where: { id: e.id }, data: { deletedAt: new Date() } });
  refresh();
  return { ok: true, id: e.id };
}

// «Отменить»: вернуть удалённую или убрать только что добавленную.
export async function restoreEntry(entryId: string): Promise<ActionResult> {
  const e = await ownedEntry(entryId);
  if (!e) return { ok: false, error: "not_found" };
  await db.entry.update({ where: { id: e.id }, data: { deletedAt: null } });
  refresh();
  return { ok: true, id: e.id };
}
