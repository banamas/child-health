"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { getActiveUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { normalizeKzPhone } from "@/lib/phone";

export type DoctorFormState = { error?: "input" | "exists"; n?: number };

async function adminClinicId() {
  const user = await getActiveUser();
  if (!user) return null;
  const m = await db.clinicMember.findFirst({ where: { phone: user.phone, role: "ADMIN", removedAt: null }, select: { clinicId: true } });
  return m?.clinicId ?? null;
}

const doctorInput = z.object({ name: z.string().trim().min(3).max(80), specialty: z.string().trim().max(60), phone: z.string() });

export async function addDoctor(prev: DoctorFormState, form: FormData): Promise<DoctorFormState> {
  const clinicId = await adminClinicId();
  if (!clinicId) return { error: "input" };
  const parsed = doctorInput.safeParse({ name: form.get("name") ?? "", specialty: form.get("specialty") ?? "", phone: form.get("phone") ?? "" });
  const phone = parsed.success ? normalizeKzPhone(parsed.data.phone) : null;
  if (!parsed.success || !phone) return { error: "input", n: prev.n };
  const existing = await db.clinicMember.findUnique({ where: { clinicId_phone: { clinicId, phone } } });
  if (existing && !existing.removedAt) return { error: "exists", n: prev.n };
  const data = { name: parsed.data.name, specialty: parsed.data.specialty || null, role: "DOCTOR" as const, removedAt: null };
  await db.clinicMember.upsert({ where: { clinicId_phone: { clinicId, phone } }, create: { clinicId, phone, ...data }, update: data });
  refresh();
  return { n: (prev.n ?? 0) + 1 };
}

export async function removeDoctor(id: string): Promise<void> {
  const clinicId = await adminClinicId();
  if (!clinicId) return;
  // Администратора убрать нельзя — иначе клиника останется без кабинета.
  await db.clinicMember.updateMany({ where: { id, clinicId, role: "DOCTOR", removedAt: null }, data: { removedAt: new Date() } });
  refresh();
}
