import { describe, expect, it } from "vitest";
import { addDays, ageOf, atLocal, dayKey, dayRange, timeOf } from "@/lib/time";

describe("Kazakhstan time (UTC+5)", () => {
  it("puts 20:30 UTC on the next local day", () => {
    expect(dayKey(new Date("2026-12-16T20:30:00Z"))).toBe("2026-12-17");
    expect(timeOf(new Date("2026-12-16T20:30:00Z"))).toBe("01:30");
  });

  it("day range starts at local midnight", () => {
    const { start, end } = dayRange("2026-12-17");
    expect(start.toISOString()).toBe("2026-12-16T19:00:00.000Z");
    expect(end.toISOString()).toBe("2026-12-17T19:00:00.000Z");
  });

  it("converts local time back to UTC", () => {
    expect(atLocal("2026-12-17", "09:10")?.toISOString()).toBe("2026-12-17T04:10:00.000Z");
    expect(atLocal("2026-12-17", "24:00")).toBeNull();
  });

  it("adds days across months", () => expect(addDays("2026-12-31", 1)).toBe("2027-01-01"));

  it("computes age in years and months", () => {
    expect(ageOf(new Date("2025-08-10T00:00:00Z"), new Date("2026-12-17T06:00:00Z"))).toEqual({ years: 1, months: 4 });
    expect(ageOf(new Date("2026-12-01T00:00:00Z"), new Date("2026-12-17T06:00:00Z"))).toEqual({ years: 0, months: 0 });
  });
});
