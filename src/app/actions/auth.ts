"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { endSession, requestOtp, safeNext, startSession, verifyOtp } from "@/lib/auth";
import { LANG_COOKIE, toLang } from "@/lib/i18n";
import { createDemoFamily, isDemo } from "@/lib/demo";
import { normalizeKzPhone } from "@/lib/phone";
import { rateLimit } from "@/lib/rate-limit";

export type AuthState = { step: "phone" | "code"; phone?: string; error?: "phone" | "too_many" | "code" | "generic"; demoCode?: string };

export async function sendCode(_: AuthState, form: FormData): Promise<AuthState> {
  const phone = normalizeKzPhone(String(form.get("phone") ?? ""));
  if (!phone) return { step: "phone", error: "phone" };
  try {
    const r = await requestOtp(phone);
    if (!r.ok) return { step: "phone", phone, error: "too_many" };
    // В демо SMS не уходит — код показываем на экране.
    return { step: "code", phone, ...(isDemo() ? { demoCode: r.code } : {}) };
  } catch (e) {
    console.error("sendCode failed", e);
    return { step: "phone", phone, error: "generic" };
  }
}

export async function checkCode(_: AuthState, form: FormData): Promise<AuthState> {
  const phone = normalizeKzPhone(String(form.get("phone") ?? ""));
  const code = String(form.get("code") ?? "").replace(/\D/g, "");
  if (!phone) return { step: "phone", error: "phone" };
  const r = await verifyOtp(phone, code);
  if (!r.ok) return { step: "code", phone, error: "code" };
  await startSession(r.userId);
  const next = safeNext(form.get("next"));
  redirect(next === "/" ? "/" : `/consent?next=${encodeURIComponent(next)}`);
}

export async function signOut(): Promise<void> {
  await endSession();
  redirect("/login");
}

export async function setLang(lang: string): Promise<void> {
  (await cookies()).set(LANG_COOKIE, toLang(lang), { path: "/", maxAge: 365 * 24 * 60 * 60, sameSite: "lax" });
}

export async function demoLogin(): Promise<AuthState> {
  if (!isDemo()) return { step: "phone", error: "generic" };
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0].trim() || h.get("x-real-ip") || "unknown";
  if (!(await rateLimit(`demo:${ip}`, 20, 60 * 60_000))) return { step: "phone", error: "too_many" };
  const { userId, childId } = await createDemoFamily();
  await startSession(userId);
  redirect(`/c/${childId}`);
}
