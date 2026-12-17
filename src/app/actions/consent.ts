"use server";

import { redirect } from "next/navigation";
import { getCurrentUser, safeNext } from "@/lib/auth";
import { db } from "@/lib/db";

export async function giveConsent(form: FormData): Promise<void> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (form.get("agree") !== "on") redirect("/consent");
  await db.user.update({ where: { id: user.id }, data: { consentAt: new Date() } });
  redirect(safeNext(form.get("next")));
}
