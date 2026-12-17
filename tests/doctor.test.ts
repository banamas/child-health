import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import {
  ACCESS_TTL_MS, createDoctorAccess, findAccessByCode, findAccessById, findAccessByToken,
  formatDoctorCode, readPass, revokeDoctorAccess, signPass,
} from "@/lib/doctor";
import { rateLimit } from "@/lib/rate-limit";

let childId = "";
let userId = "";

beforeEach(async () => {
  await db.rateHit.deleteMany();
  await db.user.deleteMany({ where: { phone: "+77010000099" } });
  const user = await db.user.create({ data: { phone: "+77010000099" } });
  const child = await db.child.create({
    data: { name: "Тест", birthDate: new Date("2025-08-10"), members: { create: { userId: user.id } } },
  });
  userId = user.id;
  childId = child.id;
});
afterAll(async () => {
  await db.child.deleteMany({ where: { name: "Тест" } });
  await db.user.deleteMany({ where: { phone: "+77010000099" } });
  await db.$disconnect();
});

describe("doctor access", () => {
  it("opens by QR token and by 9-digit code", async () => {
    const a = await createDoctorAccess(childId, userId);
    expect(a.code).toMatch(/^\d{9}$/);
    expect((await findAccessByToken(a.token))?.childId).toBe(childId);
    expect((await findAccessByCode(formatDoctorCode(a.code)))?.childId).toBe(childId);
  });

  it("does not store the token or code", async () => {
    const a = await createDoctorAccess(childId, userId);
    const row = await db.doctorAccess.findFirstOrThrow({ where: { childId } });
    expect(JSON.stringify(row)).not.toContain(a.token);
    expect(JSON.stringify(row)).not.toContain(a.code);
  });

  it("expires after the visit window", async () => {
    const past = new Date(Date.now() - ACCESS_TTL_MS - 60_000);
    const a = await createDoctorAccess(childId, userId, past);
    expect(await findAccessByToken(a.token)).toBeNull();
    expect(await findAccessByCode(a.code)).toBeNull();
  });

  it("a new QR closes the previous one", async () => {
    const first = await createDoctorAccess(childId, userId);
    const second = await createDoctorAccess(childId, userId);
    expect(await findAccessByToken(first.token)).toBeNull();
    expect(await findAccessByToken(second.token)).not.toBeNull();
  });

  it("parent can close access", async () => {
    const a = await createDoctorAccess(childId, userId);
    await revokeDoctorAccess(childId);
    expect(await findAccessByToken(a.token)).toBeNull();
    const row = await db.doctorAccess.findFirstOrThrow({ where: { childId } });
    expect(await findAccessById(row.id)).toBeNull();
  });

  it("rejects wrong or malformed codes and tokens", async () => {
    await createDoctorAccess(childId, userId);
    expect(await findAccessByCode("12345")).toBeNull();
    expect(await findAccessByToken("x".repeat(43))).toBeNull();
  });

  it("doctor pass cookie cannot be forged", () => {
    const pass = signPass("abc123");
    expect(readPass(pass)).toBe("abc123");
    expect(readPass("other." + pass.split(".")[1])).toBeNull();
    expect(readPass("abc123.deadbeef")).toBeNull();
    expect(readPass(undefined)).toBeNull();
  });

  it("limits code attempts", async () => {
    for (let i = 0; i < 10; i++) expect(await rateLimit("dcode:1.2.3.4", 10, 60_000)).toBe(true);
    expect(await rateLimit("dcode:1.2.3.4", 10, 60_000)).toBe(false);
    expect(await rateLimit("dcode:5.6.7.8", 10, 60_000)).toBe(true);
  });
});
