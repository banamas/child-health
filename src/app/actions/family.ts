"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { findChildForUser, getActiveUser } from "@/lib/auth";
import { acceptInvite, createInvite } from "@/lib/family";

async function baseUrl() {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  return `${h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https")}://${host}`;
}

export async function makeInvite(childId: string): Promise<{ ok: true; url: string } | { ok: false }> {
  const user = await getActiveUser();
  if (!user || !(await findChildForUser(user.id, childId))) return { ok: false };
  const token = await createInvite(childId, user.id);
  return { ok: true, url: `${await baseUrl()}/invite/${token}` };
}

export async function joinFamily(form: FormData): Promise<void> {
  const token = String(form.get("token") ?? "");
  const user = await getActiveUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/invite/${token}`)}`);
  const childId = await acceptInvite(token, user.id);
  redirect(childId ? `/c/${childId}` : `/invite/${token}`);
}
