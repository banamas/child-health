// Сборка отчёта для врача из записей. Без обращения к базе, чтобы легко тестировать.
import { dayKey } from "./time";
import type { EntryView } from "./entries";

export const REPORT_DAYS = 3;

export type ReportPoint = { at: Date; tenths: number };

export type Report = {
  temps: ReportPoint[];
  meds: { at: Date; name: string }[];
  maxTemp: ReportPoint | null;
  feverSince: Date | null; // первая температура ≥ 38,0° подряд до сейчас
  medCount: number;
  days: { key: string; entries: EntryView[] }[]; // новые дни сверху
};

export const FEVER = 380;

export function buildReport(entries: EntryView[]): Report {
  const sorted = [...entries].sort((a, b) => a.at.getTime() - b.at.getTime());
  const temps = sorted.filter((e) => e.type === "TEMP" && e.tempTenths != null).map((e) => ({ at: e.at, tenths: e.tempTenths! }));
  const meds = sorted.filter((e) => e.type === "MED").map((e) => ({ at: e.at, name: [e.medName, e.medDose].filter(Boolean).join(" ") }));
  const maxTemp = temps.reduce<ReportPoint | null>((m, p) => (!m || p.tenths > m.tenths ? p : m), null);

  // Начало болезни в окне отчёта: первая высокая температура.
  const firstFever = temps.find((p) => p.tenths >= FEVER);

  const byDay = new Map<string, EntryView[]>();
  for (const e of [...sorted].reverse()) {
    const k = dayKey(e.at);
    byDay.set(k, [...(byDay.get(k) ?? []), e]);
  }
  return {
    temps,
    meds,
    maxTemp,
    feverSince: firstFever?.at ?? null,
    medCount: meds.length,
    days: [...byDay.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1)).map(([key, list]) => ({ key, entries: list })),
  };
}

// Координаты графика температуры: ось X — время окна, ось Y — 35–41°.
export function chartGeometry(temps: ReportPoint[], from: Date, to: Date, w: number, h: number, pad = 28) {
  const span = to.getTime() - from.getTime();
  const x = (d: Date) => pad + ((d.getTime() - from.getTime()) / span) * (w - pad - 8);
  const y = (tenths: number) => 8 + ((410 - Math.min(410, Math.max(350, tenths))) / 60) * (h - 28);
  const pts = temps.map((p) => ({ x: x(p.at), y: y(p.tenths), tenths: p.tenths }));
  const line = pts.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
  return { x, y, pts, line };
}
