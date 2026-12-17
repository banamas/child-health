"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { getActiveUser } from "@/lib/auth";
import { db } from "@/lib/db";

export async function saveName(_: { ok?: boolean }, form: FormData): Promise<{ ok?: boolean; error?: boolean }> {
  const user = await getActiveUser();
  if (!user) return { error: true };
  const name = z.string().trim().max(40).safeParse(form.get("name"));
  if (!name.success) return { error: true };
  await db.user.update({ where: { id: user.id }, data: { name: name.data || null } });
  refresh();
  return { ok: true };
}
