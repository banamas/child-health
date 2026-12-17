import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { OTP_MAX_ATTEMPTS, requestOtp, verifyOtp } from "@/lib/auth";

const phone = "+77010000001";
let lastCode = "";
vi.spyOn(console, "info").mockImplementation((msg: string) => {
  const m = /(\d{6})$/.exec(String(msg));
  if (m) lastCode = m[1];
});

beforeEach(async () => {
  await db.otpCode.deleteMany({ where: { phone } });
  await db.user.deleteMany({ where: { phone } });
});
afterAll(async () => {
  await db.$disconnect();
});

describe("SMS login", () => {
  it("logs in with the right code and creates the user once", async () => {
    const sent = await requestOtp(phone);
    expect(sent).toEqual({ ok: true, code: lastCode });
    const r = await verifyOtp(phone, lastCode);
    expect(r.ok).toBe(true);
    // Повторно тот же код не работает.
    expect(await verifyOtp(phone, lastCode)).toEqual({ ok: false, reason: "invalid" });
    expect(await db.user.count({ where: { phone } })).toBe(1);
  });

  it("does not store the code itself", async () => {
    await requestOtp(phone);
    const row = await db.otpCode.findFirstOrThrow({ where: { phone } });
    expect(row.codeHash).not.toContain(lastCode);
  });

  it("burns the code after too many wrong attempts", async () => {
    await requestOtp(phone);
    const good = lastCode;
    const wrong = good === "000000" ? "111111" : "000000";
    for (let i = 0; i < OTP_MAX_ATTEMPTS; i++) expect((await verifyOtp(phone, wrong)).ok).toBe(false);
    expect((await verifyOtp(phone, good)).ok).toBe(false);
  });

  it("rejects an expired code", async () => {
    const past = new Date(Date.now() - 10 * 60_000);
    await requestOtp(phone, past);
    expect((await verifyOtp(phone, lastCode)).ok).toBe(false);
  });

  it("limits how many codes a number can request", async () => {
    for (let i = 0; i < 3; i++) expect((await requestOtp(phone)).ok).toBe(true);
    expect(await requestOtp(phone)).toEqual({ ok: false, reason: "rate_limited" });
  });
});
