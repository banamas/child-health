import { afterAll, describe, expect, it } from "vitest";
import { buildReport } from "@/lib/report";
import { clinicStats } from "@/lib/clinic";
import { db } from "@/lib/db";
import { DEMO_PREFIX, createDemoFamily } from "@/lib/demo";

afterAll(async () => {
  await db.child.deleteMany({ where: { members: { some: { user: { phone: { startsWith: DEMO_PREFIX } } } } } });
  await db.user.deleteMany({ where: { phone: { startsWith: DEMO_PREFIX } } });
  await db.clinic.deleteMany({ where: { members: { every: { phone: { startsWith: DEMO_PREFIX } } } } });
  await db.$disconnect();
});

describe("demo family", () => {
  it("creates a sick child, a family, a clinic with reports", async () => {
    const now = new Date();
    const { userId, childId } = await createDemoFamily(now);
    const child = await db.child.findUniqueOrThrow({ where: { id: childId }, include: { members: true, questions: true, vaccinations: true } });
    expect(child.name).toBe("Айша");
    expect(child.members.map((m) => m.userId)).toContain(userId);
    expect(child.members).toHaveLength(2);
    expect(child.questions.length).toBeGreaterThan(0);

    const entries = await db.entry.findMany({ where: { childId }, orderBy: { at: "asc" } });
    expect(entries.every((e) => e.at <= now)).toBe(true);
    const report = buildReport(entries.map((e) => ({ ...e, type: e.type })));
    expect(report.maxTemp?.tenths).toBeGreaterThanOrEqual(386);

    const user = await db.user.findUniqueOrThrow({ where: { id: userId } });
    expect(user.consentAt).not.toBeNull();
    const admin = await db.clinicMember.findFirstOrThrow({ where: { phone: user.phone, role: "ADMIN" } });
    const stats = await clinicStats(admin.clinicId, now);
    expect(stats.rows).toHaveLength(4);
    expect(stats.total).toBe(9);
  });

  it("gives each visitor their own family", async () => {
    const a = await createDemoFamily();
    const b = await createDemoFamily();
    expect(a.userId).not.toBe(b.userId);
    expect(a.childId).not.toBe(b.childId);
  });
});

describe("demo timeline", () => {
  it("is full at any time of day: last entry about 20 minutes ago", async () => {
    for (const iso of ["2026-12-17T19:05:00Z", "2026-12-18T04:00:00Z", "2026-12-18T15:30:00Z"]) {
      const now = new Date(iso);
      const { childId } = await createDemoFamily(now);
      const last = await db.entry.findFirstOrThrow({ where: { childId }, orderBy: { at: "desc" } });
      const ago = (now.getTime() - last.at.getTime()) / 60_000;
      expect(ago).toBeGreaterThanOrEqual(20);
      expect(ago).toBeLessThan(26);
      expect(await db.entry.count({ where: { childId } })).toBeGreaterThan(30);
    }
  });
});
