import { describe, expect, it } from "vitest";
import type { EntryView } from "@/lib/entries";
import { buildReport, chartGeometry } from "@/lib/report";

let n = 0;
const e = (iso: string, v: Partial<EntryView>): EntryView => ({
  id: String(n++), type: "OTHER", at: new Date(iso), endAt: null, tempTenths: null,
  medName: null, medDose: null, data: null, note: null, ...v,
});

const entries = [
  e("2026-12-15T14:40:00Z", { type: "TEMP", tempTenths: 382 }),
  e("2026-12-15T16:00:00Z", { type: "TEMP", tempTenths: 389 }),
  e("2026-12-15T17:10:00Z", { type: "MED", medName: "Ибупрофен", medDose: "100 мг" }),
  e("2026-12-16T03:00:00Z", { type: "FOOD", data: { items: ["Каша"] } }),
  e("2026-12-17T04:10:00Z", { type: "TEMP", tempTenths: 375 }),
];

describe("doctor report", () => {
  const r = buildReport(entries);
  it("finds the maximum temperature", () => expect(r.maxTemp?.tenths).toBe(389));
  it("finds when fever started", () => expect(r.feverSince?.toISOString()).toBe("2026-12-15T14:40:00.000Z"));
  it("counts medicines", () => {
    expect(r.medCount).toBe(1);
    expect(r.meds[0].name).toBe("Ибупрофен 100 мг");
  });
  it("groups by Kazakhstan day, newest first", () => {
    expect(r.days.map((d) => d.key)).toEqual(["2026-12-17", "2026-12-16", "2026-12-15"]);
    expect(r.days[2].entries[0].type).toBe("MED"); // внутри дня тоже новые сверху
  });
  it("has no fever when all temperatures are normal", () => {
    expect(buildReport([e("2026-12-17T04:10:00Z", { type: "TEMP", tempTenths: 369 })]).feverSince).toBeNull();
  });
  it("draws higher temperatures higher on the chart", () => {
    const g = chartGeometry(r.temps, new Date("2026-12-14T19:00:00Z"), new Date("2026-12-17T19:00:00Z"), 640, 220);
    expect(g.pts).toHaveLength(3);
    expect(g.pts[1].y).toBeLessThan(g.pts[0].y);
    expect(g.line.startsWith("M")).toBe(true);
  });
});
