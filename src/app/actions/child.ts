"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { dayKey } from "@/lib/time";

export type ChildState = { error?: "name" | "birth" };

const childInput = z.object({
  name: z.string().trim().min(1).max(40),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  allergies: z.string().trim().max(200).optional(),
});

export async function createChild(_: ChildState, form: FormData): Promise<ChildState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const parsed = childInput.safeParse({
    name: form.get("name"),
    birthDate: form.get("birthDate"),
    allergies: form.get("allergies") || undefined,
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.path[0] === "name" ? "name" : "birth" };
  }
  const birth = new Date(parsed.data.birthDate + "T00:00:00Z");
  // Дата рождения не в будущем и не старше 18 лет.
  const today = dayKey(new Date());
  const oldest = `${Number(today.slice(0, 4)) - 18}${today.slice(4)}`;
  if (Number.isNaN(birth.getTime()) || parsed.data.birthDate > today || parsed.data.birthDate < oldest) {
    return { error: "birth" };
  }

  const child = await db.child.create({
    data: {
      name: parsed.data.name,
      birthDate: birth,
      allergies: parsed.data.allergies || null,
      members: { create: { userId: user.id } },
    },
  });
  redirect(`/c/${child.id}`);
}
