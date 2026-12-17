import "server-only";
import { db } from "./db";
import { hashSecret, newToken } from "./crypto";

export const INVITE_TTL_MS = 7 * 24 * 60 * 60_000;
const inviteHash = (t: string) => hashSecret(`invite:${t}`);

export async function createInvite(childId: string, userId: string, now = new Date()) {
  const token = newToken();
  await db.invite.create({
    data: { childId, createdById: userId, tokenHash: inviteHash(token), expiresAt: new Date(now.getTime() + INVITE_TTL_MS), createdAt: now },
  });
  return token;
}

export async function findInvite(token: string, now = new Date()) {
  if (!token || token.length > 100) return null;
  return db.invite.findFirst({
    where: { tokenHash: inviteHash(token), usedAt: null, expiresAt: { gt: now } },
    include: { child: { select: { id: true, name: true } }, createdBy: { select: { name: true, phone: true } } },
  });
}

// Ребёнок по ссылке, даже использованной: уже вступивший член семьи просто попадает в дневник.
export async function inviteChildId(token: string): Promise<string | null> {
  if (!token || token.length > 100) return null;
  const row = await db.invite.findUnique({ where: { tokenHash: inviteHash(token) }, select: { childId: true } });
  return row?.childId ?? null;
}

// Принять приглашение. Ссылка срабатывает один раз; уже состоящий в семье просто проходит.
export async function acceptInvite(token: string, userId: string, now = new Date()): Promise<string | null> {
  const invite = await findInvite(token, now);
  if (!invite) return null;
  const already = await db.membership.findUnique({ where: { userId_childId: { userId, childId: invite.childId } } });
  if (already) return invite.childId;
  const used = await db.invite.updateMany({ where: { id: invite.id, usedAt: null }, data: { usedAt: now } });
  if (used.count !== 1) return null;
  await db.membership.create({ data: { userId, childId: invite.childId } });
  return invite.childId;
}
