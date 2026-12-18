import { describe, expect, it } from "vitest";
import { findIllness, illnessDay, perDay } from "@/lib/illness";

const at = (iso: string) => new Date(iso);
const T = (iso: string, t: number) => ({ at: at(iso), type: "TEMP", tempTenths: t });
const S = (iso: string) => ({ at: at(iso), type: "SYMPTOM", tempTenths: null });
const now = at("2026-12-17T08:00:00Z"); // 13:00 в Казахстане

describe("illness", () => {
  it("starts at the first fever or symptom and counts calendar days", () => {
    const r = findIllness([S("2026-12-15T05:00:00Z"), T("2026-12-15T14:00:00Z", 384), T("2026-12-16T10:00:00Z", 372), T("2026-12-17T05:00:00Z", 387)], now, null);
    expect(r).toEqual({ state: "sick", start: at("2026-12-15T05:00:00Z"), day: 3 });
  });

  it("ignores normal temperatures", () => {
    expect(findIllness([T("2026-12-16T10:00:00Z", 368)], now, null)).toEqual({ state: "none" });
  });

  it("a gap over two days starts a new illness", () => {
    const r = findIllness([T("2026-12-05T10:00:00Z", 390), T("2026-12-16T10:00:00Z", 385)], now, null);
    expect(r.state === "sick" && r.start).toEqual(at("2026-12-16T10:00:00Z"));
  });

  it("ends by itself after three quiet days", () => {
    expect(findIllness([T("2026-12-13T10:00:00Z", 390)], now, null)).toEqual({ state: "none" });
  });

  it("closed by the parent, and a new fever after that opens a new one", () => {
    const sig = [T("2026-12-15T10:00:00Z", 390), T("2026-12-16T10:00:00Z", 385)];
    const rec = at("2026-12-16T12:00:00Z");
    expect(findIllness(sig, now, rec)).toEqual({ state: "recovered", start: at("2026-12-15T10:00:00Z"), end: rec });
    const again = findIllness([...sig, T("2026-12-17T06:00:00Z", 381)], now, rec);
    expect(again).toEqual({ state: "sick", start: at("2026-12-17T06:00:00Z"), day: 1 });
  });

  it("day number follows the Kazakhstan calendar", () => {
    // 23:30 в Казахстане 15-го и 00:30 16-го — уже второй день.
    expect(illnessDay(at("2026-12-15T18:30:00Z"), at("2026-12-15T19:30:00Z"))).toBe(2);
  });

  it("builds the per-day table", () => {
    const rows = perDay(
      [
        { at: at("2026-12-16T03:00:00Z"), type: "TEMP", tempTenths: 381, data: null },
        { at: at("2026-12-16T09:00:00Z"), type: "TEMP", tempTenths: 389, data: null },
        { at: at("2026-12-16T04:00:00Z"), type: "DIAPER", tempTenths: null, data: { kind: "wet" } },
        { at: at("2026-12-16T05:00:00Z"), type: "DIAPER", tempTenths: null, data: { kind: "dirty" } },
        { at: at("2026-12-16T06:00:00Z"), type: "MED", tempTenths: null, data: null },
        { at: at("2026-12-16T07:00:00Z"), type: "FOOD", tempTenths: null, data: { amount: "none" } },
        { at: at("2026-12-16T08:00:00Z"), type: "FOOD", tempTenths: null, data: { amount: "some" } },
      ],
      ["2026-12-16", "2026-12-17"],
    );
    expect(rows[0]).toEqual({ key: "2026-12-16", maxTemp: 389, wet: 1, meds: 1, appetite: "little" });
    expect(rows[1]).toEqual({ key: "2026-12-17", maxTemp: null, wet: 0, meds: 0, appetite: null });
  });
});
