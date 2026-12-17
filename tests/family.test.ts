import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { INVITE_TTL_MS, acceptInvite, createInvite, findInvite } from "@/lib/family";

const PHONES = ["+77010000201", "+77010000202", "+77010000203"];
let childId = "";
let ownerId = "";
let guestId = "";

beforeEach(async () => {
  await db.user.deleteMany({ where: { phone: { in: PHONES } } });
  await db.child.deleteMany({ where: { name: "Семья" } });
  const [owner, guest] = await Promise.all(PHONES.slice(0, 2).map((phone) => db.user.create({ data: { phone } })));
  const child = await db.child.create({ data: { name: "Семья", birthDate: new Date("2025-01-01"), members: { create: { userId: owner.id } } } });
  ownerId = owner.id;
  guestId = guest.id;
  childId = child.id;
});
afterAll(async () => {
  await db.child.deleteMany({ where: { name: "Семья" } });
  await db.user.deleteMany({ where: { phone: { in: PHONES } } });
  await db.$disconnect();
});

describe("family invites", () => {
  it("adds the guest as an equal member and stores only a hash", async () => {
    const token = await createInvite(childId, ownerId);
    const row = await db.invite.findFirstOrThrow({ where: { childId } });
    expect(JSON.stringify(row)).not.toContain(token);
    expect(await acceptInvite(token, guestId)).toBe(childId);
    expect(await db.membership.count({ where: { childId } })).toBe(2);
  });

  it("works once", async () => {
    const token = await createInvite(childId, ownerId);
    expect(await acceptInvite(token, guestId)).toBe(childId);
    const third = await db.user.create({ data: { phone: PHONES[2] } });
    expect(await acceptInvite(token, third.id)).toBeNull();
    expect(await db.membership.count({ where: { childId, userId: third.id } })).toBe(0);
  });

  it("expires after 7 days", async () => {
    const now = new Date();
    const token = await createInvite(childId, ownerId, now);
    expect(await findInvite(token, new Date(now.getTime() + INVITE_TTL_MS - 1000))).not.toBeNull();
    expect(await acceptInvite(token, guestId, new Date(now.getTime() + INVITE_TTL_MS + 1000))).toBeNull();
  });

  it("does not burn the link for someone already in the family", async () => {
    const token = await createInvite(childId, ownerId);
    expect(await acceptInvite(token, ownerId)).toBe(childId);
    expect(await acceptInvite(token, guestId)).toBe(childId);
  });

  it("rejects unknown tokens", async () => {
    expect(await acceptInvite("nope", guestId)).toBeNull();
  });
});
