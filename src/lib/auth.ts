import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { db } from "./db";
import { hashSecret, newOtp, newToken, safeEqualHex } from "./crypto";
import { getSmsProvider } from "./sms";

export const OTP_DIGITS = 6;
export const OTP_TTL_MS = 5 * 60_000;
export const OTP_MAX_ATTEMPTS = 5;
// Не больше 3 кодов на номер за 10 минут и 10 за сутки.
const OTP_WINDOW_MS = 10 * 60_000;
const OTP_PER_WINDOW = 3;
const OTP_PER_DAY = 10;

export const SESSION_COOKIE = "sid";
const SESSION_TTL_MS = 90 * 24 * 60 * 60_000;

const otpHash = (phone: string, code: string) => hashSecret(`otp:${phone}:${code}`);

export type RequestOtpResult = { ok: true; code: string } | { ok: false; reason: "rate_limited" };

export async function requestOtp(phone: string, now = new Date()): Promise<RequestOtpResult> {
  const [recent, today] = await Promise.all([
    db.otpCode.count({ where: { phone, createdAt: { gt: new Date(now.getTime() - OTP_WINDOW_MS) } } }),
    db.otpCode.count({ where: { phone, createdAt: { gt: new Date(now.getTime() - 24 * 60 * 60_000) } } }),
  ]);
  if (recent >= OTP_PER_WINDOW || today >= OTP_PER_DAY) return { ok: false, reason: "rate_limited" };

  const code = newOtp(OTP_DIGITS);
  await db.otpCode.create({
    data: { phone, codeHash: otpHash(phone, code), expiresAt: new Date(now.getTime() + OTP_TTL_MS), createdAt: now },
  });
  await getSmsProvider().send(phone, `Код для входа: ${code}`);
  return { ok: true, code };
}

export type VerifyOtpResult = { ok: true; userId: string } | { ok: false; reason: "invalid" };

// Проверяет последний выданный код. После 5 ошибок код сгорает.
export async function verifyOtp(phone: string, code: string, now = new Date()): Promise<VerifyOtpResult> {
  if (!new RegExp(`^\\d{${OTP_DIGITS}}$`).test(code)) return { ok: false, reason: "invalid" };
  const otp = await db.otpCode.findFirst({
    where: { phone, usedAt: null, expiresAt: { gt: now }, attempts: { lt: OTP_MAX_ATTEMPTS } },
    orderBy: { createdAt: "desc" },
  });
  if (!otp) return { ok: false, reason: "invalid" };

  if (!safeEqualHex(otp.codeHash, otpHash(phone, code))) {
    await db.otpCode.update({ where: { id: otp.id }, data: { attempts: { increment: 1 } } });
    return { ok: false, reason: "invalid" };
  }

  // Код одноразовый: помечаем, только если его ещё никто не использовал.
  const used = await db.otpCode.updateMany({ where: { id: otp.id, usedAt: null }, data: { usedAt: now } });
  if (used.count !== 1) return { ok: false, reason: "invalid" };

  const user = await db.user.upsert({ where: { phone }, update: {}, create: { phone } });
  return { ok: true, userId: user.id };
}

export async function startSession(userId: string): Promise<void> {
  const token = newToken();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await db.session.create({ data: { userId, tokenHash: hashSecret(`sid:${token}`), expiresAt } });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function endSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { tokenHash: hashSecret(`sid:${token}`) } });
  store.delete(SESSION_COOKIE);
}

// Текущий пользователь или null. Один запрос к базе на один рендер.
export const getCurrentUser = cache(async () => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await db.session.findUnique({
    where: { tokenHash: hashSecret(`sid:${token}`) },
    include: { user: true },
  });
  if (!session || session.expiresAt <= new Date()) return null;
  return session.user;
});

// Ребёнок, если у пользователя есть к нему доступ.
export async function findChildForUser(userId: string, childId: string) {
  return db.child.findFirst({ where: { id: childId, members: { some: { userId } } } });
}

// Пользователь, давший согласие на обработку данных. Для серверных действий.
export async function getActiveUser() {
  const user = await getCurrentUser();
  return user?.consentAt ? user : null;
}

// Безопасный адрес возврата после входа: только внутренние пути.
export function safeNext(next: unknown): string {
  return typeof next === "string" && /^\/(?!\/)[\w\-/?=&.%]*$/.test(next) ? next : "/";
}
