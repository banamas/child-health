import "server-only";
import { db } from "./db";
import { hashSecret, newOtp, newToken, safeEqualHex } from "./crypto";

export const ACCESS_TTL_MS = 3 * 60 * 60_000; // 3 часа на приём
export const CODE_DIGITS = 9;

const tokenHash = (t: string) => hashSecret(`doc-token:${t}`);
const codeHash = (c: string) => hashSecret(`doc-code:${c}`);

// "482915307" → "482 915 307"
export function formatDoctorCode(code: string): string {
  return code.replace(/\D/g, "").replace(/(\d{3})(?=\d)/g, "$1 ");
}

// Новый доступ. Прежние открытые доступы к этому ребёнку закрываются.
export async function createDoctorAccess(childId: string, userId: string, now = new Date()) {
  const token = newToken();
  const code = newOtp(CODE_DIGITS);
  const expiresAt = new Date(now.getTime() + ACCESS_TTL_MS);
  await db.$transaction([
    db.doctorAccess.updateMany({ where: { childId, revokedAt: null, expiresAt: { gt: now } }, data: { revokedAt: now } }),
    db.doctorAccess.create({
      data: { childId, createdById: userId, tokenHash: tokenHash(token), codeHash: codeHash(code), expiresAt, createdAt: now },
    }),
  ]);
  return { token, code, expiresAt };
}

export async function revokeDoctorAccess(childId: string, now = new Date()) {
  await db.doctorAccess.updateMany({ where: { childId, revokedAt: null, expiresAt: { gt: now } }, data: { revokedAt: now } });
}

const active = (now: Date) => ({ revokedAt: null, expiresAt: { gt: now } });

export async function findAccessByToken(token: string, now = new Date()) {
  if (!token || token.length > 100) return null;
  return db.doctorAccess.findFirst({ where: { tokenHash: tokenHash(token), ...active(now) } });
}

export async function findAccessByCode(code: string, now = new Date()) {
  const digits = code.replace(/\D/g, "");
  if (digits.length !== CODE_DIGITS) return null;
  return db.doctorAccess.findFirst({ where: { codeHash: codeHash(digits), ...active(now) } });
}

export async function findAccessById(id: string, now = new Date()) {
  return db.doctorAccess.findFirst({ where: { id, ...active(now) } });
}

// Пропуск врача после ввода кода: cookie "id.подпись", живёт до конца доступа.
export const DOCTOR_COOKIE = "dpass";
export function signPass(accessId: string): string {
  return `${accessId}.${hashSecret(`doc-pass:${accessId}`)}`;
}
export function readPass(value: string | undefined): string | null {
  if (!value) return null;
  const [id, sig] = value.split(".");
  if (!id || !sig || !/^[0-9a-f]+$/.test(sig)) return null;
  return safeEqualHex(sig, hashSecret(`doc-pass:${id}`)) ? id : null;
}

// Отмечаем просмотр, чтобы родитель видел, что врач открыл отчёт.
export async function markViewed(accessId: string, now = new Date()) {
  await db.doctorAccess.update({
    where: { id: accessId },
    data: { lastViewedAt: now, viewCount: { increment: 1 } },
  });
  await db.doctorAccess.updateMany({ where: { id: accessId, firstViewedAt: null }, data: { firstViewedAt: now } });
}
