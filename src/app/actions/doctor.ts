"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import QRCode from "qrcode";
import { findChildForUser, getCurrentUser } from "@/lib/auth";
import { DOCTOR_COOKIE, createDoctorAccess, findAccessByCode, formatDoctorCode, revokeDoctorAccess, signPass } from "@/lib/doctor";
import { rateLimit } from "@/lib/rate-limit";

export type DoctorQr = { ok: true; url: string; code: string; svg: string; expiresAt: string; codePage: string } | { ok: false };

async function baseUrl() {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export async function showDoctorQr(childId: string): Promise<DoctorQr> {
  const user = await getCurrentUser();
  if (!user || !(await findChildForUser(user.id, childId))) return { ok: false };
  const { token, code, expiresAt } = await createDoctorAccess(childId, user.id);
  const base = await baseUrl();
  const url = `${base}/d/${token}`;
  const svg = await QRCode.toString(url, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#16181d", light: "#ffffff" } });
  refresh();
  return { ok: true, url, code: formatDoctorCode(code), svg, expiresAt: expiresAt.toISOString(), codePage: `${base.replace(/^https?:\/\//, "")}/doctor` };
}

export async function closeDoctorAccess(childId: string): Promise<void> {
  const user = await getCurrentUser();
  if (!user || !(await findChildForUser(user.id, childId))) return;
  await revokeDoctorAccess(childId);
  refresh();
}

export type CodeState = { error?: "code" | "too_many" };

async function clientIp() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip") || "unknown";
}

// Врач вводит код на своём компьютере. Не больше 10 попыток за 10 минут с адреса.
export async function enterDoctorCode(_: CodeState, form: FormData): Promise<CodeState> {
  if (!(await rateLimit(`dcode:${await clientIp()}`, 10, 10 * 60_000))) return { error: "too_many" };
  const access = await findAccessByCode(String(form.get("code") ?? ""));
  if (!access) return { error: "code" };
  (await cookies()).set(DOCTOR_COOKIE, signPass(access.id), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/d",
    expires: access.expiresAt,
  });
  redirect("/d/view");
}
