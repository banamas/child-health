"use server";

import { refresh } from "next/cache";
import { findChildForUser, getActiveUser } from "@/lib/auth";
import { db } from "@/lib/db";

const MAX_OPEN_QUESTIONS = 20;

async function member(childId: string) {
  const user = await getActiveUser();
  return user && (await findChildForUser(user.id, childId)) ? user : null;
}

export async function addQuestion(childId: string, form: FormData): Promise<void> {
  const user = await member(childId);
  const text = String(form.get("text") ?? "").trim().slice(0, 300);
  if (!user || !text) return;
  const open = await db.question.count({ where: { childId, doneAt: null } });
  if (open >= MAX_OPEN_QUESTIONS) return;
  await db.question.create({ data: { childId, authorId: user.id, text } });
  refresh();
}

export async function markQuestionDone(childId: string, id: string): Promise<void> {
  if (!(await member(childId))) return;
  await db.question.updateMany({ where: { id, childId, doneAt: null }, data: { doneAt: new Date() } });
  refresh();
}

export async function deleteQuestion(childId: string, id: string): Promise<void> {
  if (!(await member(childId))) return;
  await db.question.deleteMany({ where: { id, childId } });
  refresh();
}
