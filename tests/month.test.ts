import { describe, expect, it } from "vitest";
import { addMonths, buildMonth, isMonthKey, sleepByDay, type MonthEntry } from "@/lib/month";

const now = new Date("2026-12-17T06:00:00Z"); // 17 декабря, 11:00 по Казахстану
const e = (iso: string, v: Partial<MonthEntry> = {}): MonthEntry => ({ type: "OTHER", at: new Date(iso), endAt: null, tempTenths: null, ...v });

describe("month calendar", () => {
  it("starts weeks on Monday and covers the month", () => {
    const m = buildMonth("2026-12", [], now);
    // 1 декабря 2026 — вторник, значит первая клетка — понедельник 30 ноября.
    expect(m.weeks[0][0].key).toBe("2026-11-30");
    expect(m.weeks[0][1].key).toBe("2026-12-01");
    expect(m.weeks.at(-1)!.some((c) => c.key === "2026-12-31")).toBe(true);
    expect(m.weeks.every((w) => w.length === 7)).toBe(true);
  });

  it("marks today and future days", () => {
    const cells = buildMonth("2026-12", [], now).weeks.flat();
    expect(cells.find((c) => c.isToday)?.key).toBe("2026-12-17");
    expect(cells.find((c) => c.key === "2026-12-18")?.future).toBe(true);
  });

  it("keeps the highest temperature of each day and counts sick days", () => {
    const m = buildMonth("2026-12", [
      e("2026-12-15T14:00:00Z", { type: "TEMP", tempTenths: 382 }),
      e("2026-12-15T16:00:00Z", { type: "TEMP", tempTenths: 389 }),
      e("2026-12-16T05:00:00Z", { type: "TEMP", tempTenths: 374 }),
      e("2026-12-16T06:00:00Z", { type: "MED" }),
    ], now);
    const cells = m.weeks.flat();
    expect(cells.find((c) => c.key === "2026-12-15")?.maxTemp).toBe(389);
    expect(cells.find((c) => c.key === "2026-12-16")?.count).toBe(2);
    expect(m.sickDays).toBe(1);
    expect(m.medCount).toBe(1);
  });

  it("splits sleep across midnight", () => {
    // 22:00 16 дек → 06:00 17 дек по Казахстану
    const s = sleepByDay([e("2026-12-16T17:00:00Z", { type: "SLEEP", endAt: new Date("2026-12-17T01:00:00Z") })], now);
    expect(s.get("2026-12-16")).toBe(120);
    expect(s.get("2026-12-17")).toBe(360);
  });

  it("validates and moves months", () => {
    expect(isMonthKey("2026-12")).toBe(true);
    expect(isMonthKey("2026-13")).toBe(false);
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(addMonths("2026-01", -1)).toBe("2025-12");
  });
});
