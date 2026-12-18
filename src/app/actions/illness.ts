"use server";

import { refresh } from "next/cache";
import { findChildForUser, getActiveUser } from "@/lib/auth";
import { db } from "@/lib/db";

async function member(childId: string) {
  const user = await getActiveUser();
  return user && (await findChildForUser(user.id, childId)) ? user : null;
}

// «Ребёнок выздоровел»: признаки до этой минуты больше не считаются болезнью.
export async function markRecovered(childId: string): Promise<void> {
  if (!(await member(childId))) return;
  await db.child.update({ where: { id: childId }, data: { recoveredAt: new Date() } });
  refresh();
}

// «Открыть снова»: отметка снимается, болезнь снова видна.
export async function reopenIllness(childId: string): Promise<void> {
  if (!(await member(childId))) return;
  await db.child.update({ where: { id: childId }, data: { recoveredAt: null } });
  refresh();
}
