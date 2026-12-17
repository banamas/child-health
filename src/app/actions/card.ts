"use server";

import { refresh } from "next/cache";
import { findChildForUser, getActiveUser } from "@/lib/auth";
import { cardInput, parseMeasurement, parseVaccination } from "@/lib/card";
import { db } from "@/lib/db";

export type FormState = { ok?: boolean; error?: boolean; n?: number };

async function childFor(childId: string) {
  const user = await getActiveUser();
  return user ? findChildForUser(user.id, childId) : null;
}
const birthKey = (d: Date) => d.toISOString().slice(0, 10);

export async function saveCard(childId: string, prev: FormState, form: FormData): Promise<FormState> {
  const child = await childFor(childId);
  if (!child) return { error: true };
  const parsed = cardInput.safeParse(Object.fromEntries(["allergies", "bloodType", "chronic", "birthWeightG", "birthHeightCm"].map((k) => [k, form.get(k) ?? ""])));
  if (!parsed.success) return { error: true };
  await db.child.update({ where: { id: child.id }, data: parsed.data });
  refresh();
  return { ok: true, n: (prev.n ?? 0) + 1 };
}

export async function addMeasurement(childId: string, prev: FormState, form: FormData): Promise<FormState> {
  const child = await childFor(childId);
  if (!child) return { error: true };
  const m = parseMeasurement({ date: form.get("date"), weight: form.get("weight"), height: form.get("height") }, birthKey(child.birthDate));
  if (!m) return { error: true };
  await db.measurement.create({ data: { childId: child.id, date: new Date(m.date + "T00:00:00Z"), weightG: m.weightG, heightCm: m.heightCm } });
  refresh();
  return { ok: true, n: (prev.n ?? 0) + 1 };
}

export async function addVaccination(childId: string, prev: FormState, form: FormData): Promise<FormState> {
  const child = await childFor(childId);
  if (!child) return { error: true };
  const v = parseVaccination({ name: form.get("name"), date: form.get("date") }, birthKey(child.birthDate));
  if (!v) return { error: true };
  await db.vaccination.create({ data: { childId: child.id, name: v.name, date: new Date(v.date + "T00:00:00Z") } });
  refresh();
  return { ok: true, n: (prev.n ?? 0) + 1 };
}

export async function deleteMeasurement(childId: string, id: string): Promise<void> {
  if (!(await childFor(childId))) return;
  await db.measurement.deleteMany({ where: { id, childId } });
  refresh();
}

export async function deleteVaccination(childId: string, id: string): Promise<void> {
  if (!(await childFor(childId))) return;
  await db.vaccination.deleteMany({ where: { id, childId } });
  refresh();
}
