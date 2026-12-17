"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { endSession, requestOtp, startSession, verifyOtp } from "@/lib/auth";
import { LANG_COOKIE, toLang } from "@/lib/i18n";
import { normalizeKzPhone } from "@/lib/phone";

export type AuthState = { step: "phone" | "code"; phone?: string; error?: "phone" | "too_many" | "code" | "generic" };

export async function sendCode(_: AuthState, form: FormData): Promise<AuthState> {
  const phone = normalizeKzPhone(String(form.get("phone") ?? ""));
  if (!phone) return { step: "phone", error: "phone" };
  try {
    const r = await requestOtp(phone);
    if (!r.ok) return { step: "phone", phone, error: "too_many" };
  } catch (e) {
    console.error("sendCode failed", e);
    return { step: "phone", phone, error: "generic" };
  }
  return { step: "code", phone };
}

export async function checkCode(_: AuthState, form: FormData): Promise<AuthState> {
  const phone = normalizeKzPhone(String(form.get("phone") ?? ""));
  const code = String(form.get("code") ?? "").replace(/\D/g, "");
  if (!phone) return { step: "phone", error: "phone" };
  const r = await verifyOtp(phone, code);
  if (!r.ok) return { step: "code", phone, error: "code" };
  await startSession(r.userId);
  redirect("/");
}

export async function signOut(): Promise<void> {
  await endSession();
  redirect("/login");
}

export async function setLang(lang: string): Promise<void> {
  (await cookies()).set(LANG_COOKIE, toLang(lang), { path: "/", maxAge: 365 * 24 * 60 * 60, sameSite: "lax" });
}
