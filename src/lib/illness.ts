import { FEVER } from "./report";
import { dayKey } from "./time";

// Признак болезни: температура от 38° или записанный симптом.
export type Signal = { at: Date; type: string; tempTenths: number | null };
export const isSickSignal = (e: Signal) => (e.type === "TEMP" && (e.tempTenths ?? 0) >= FEVER) || e.type === "SYMPTOM";

const H = 60 * 60_000;
export const ILLNESS_GAP_MS = 48 * H; // больше двух суток без признаков — уже другая болезнь
export const ILLNESS_QUIET_MS = 72 * H; // трое суток без признаков — болезнь прошла сама
export const LOOKBACK_MS = 14 * 24 * H;

export type Illness =
  | { state: "none" }
  | { state: "sick"; start: Date; day: number }
  | { state: "recovered"; start: Date; end: Date };

// Начало последнего эпизода: признаки идут друг за другом с перерывами не больше двух суток.
function lastEpisode(times: Date[]): { start: Date; end: Date } | null {
  if (times.length === 0) return null;
  const sorted = [...times].sort((a, b) => a.getTime() - b.getTime());
  let start = sorted[0];
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i].getTime() - sorted[i - 1].getTime() > ILLNESS_GAP_MS) start = sorted[i];
  }
  return { start, end: sorted[sorted.length - 1] };
}

// Номер дня болезни по календарю Казахстана: день начала — первый.
export function illnessDay(start: Date, now: Date): number {
  return Math.round((Date.parse(dayKey(now)) - Date.parse(dayKey(start))) / (24 * H)) + 1;
}

export function findIllness(signals: Signal[], now: Date, recoveredAt: Date | null): Illness {
  const since = now.getTime() - LOOKBACK_MS;
  const times = signals.filter(isSickSignal).map((s) => s.at).filter((t) => t.getTime() >= since && t <= now);
  const after = recoveredAt ? times.filter((t) => t > recoveredAt) : times;
  const ep = lastEpisode(after);
  if (ep && now.getTime() - ep.end.getTime() <= ILLNESS_QUIET_MS) {
    return { state: "sick", start: ep.start, day: illnessDay(ep.start, now) };
  }
  if (recoveredAt && after.length === 0 && now.getTime() - recoveredAt.getTime() <= 7 * 24 * H) {
    const before = lastEpisode(times.filter((t) => t <= recoveredAt));
    if (before) return { state: "recovered", start: before.start, end: recoveredAt };
  }
  return { state: "none" };
}

// Таблица «По дням» за последние дни болезни.
export type DayRow = { key: string; maxTemp: number | null; wet: number; meds: number; appetite: "good" | "little" | null };
type DayEntry = { at: Date; type: string; tempTenths: number | null; data: unknown };

export function perDay(entries: DayEntry[], keys: string[]): DayRow[] {
  return keys.map((key) => {
    const day = entries.filter((e) => dayKey(e.at) === key);
    const temps = day.filter((e) => e.type === "TEMP" && e.tempTenths != null).map((e) => e.tempTenths!);
    const kind = (e: DayEntry) => (e.data && typeof e.data === "object" ? (e.data as Record<string, unknown>) : {});
    const wet = day.filter((e) => e.type === "DIAPER" && ["wet", "both"].includes(String(kind(e).kind))).length;
    const foods = day.filter((e) => e.type === "FOOD" && kind(e).amount);
    const ateAll = foods.filter((e) => kind(e).amount === "all").length;
    return {
      key,
      maxTemp: temps.length ? Math.max(...temps) : null,
      wet,
      meds: day.filter((e) => e.type === "MED").length,
      appetite: foods.length === 0 ? null : ateAll * 2 >= foods.length ? "good" : "little",
    };
  });
}
