import "server-only";
import { createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

function secret(): string {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("AUTH_SECRET must be at least 32 characters");
  return s;
}

// Хеш с секретом: утечка базы не раскрывает ни коды, ни токены.
export function hashSecret(value: string): string {
  return createHmac("sha256", secret()).update(value).digest("hex");
}

export function safeEqualHex(a: string, b: string): boolean {
  const ba = Buffer.from(a, "hex");
  const bb = Buffer.from(b, "hex");
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

export function newToken(): string {
  return randomBytes(32).toString("base64url");
}

export function newOtp(digits: number): string {
  return String(randomInt(0, 10 ** digits)).padStart(digits, "0");
}
