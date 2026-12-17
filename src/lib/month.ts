// Календарь месяца и сводка. Без обращения к базе, чтобы легко тестировать.
import { addDays, dayKey, dayRange } from "./time";

export type MonthEntry = { type: string; at: Date; endAt: Date | null; tempTenths: number | null };

export type MonthCell = {
  key: string;
  day: number;
  inMonth: boolean;
  isToday: boolean;
  future: boolean;
  maxTemp: number | null;
  count: number;
};

export type MonthView = {
  month: string; // "2026-12"
  weeks: MonthCell[][];
  sickDays: number; // дни с температурой ≥ 38,0°
  avgSleepMin: number | null; // среднее за дни, где сон записан
  medCount: number;
};

export function isMonthKey(s: string | undefined | null): s is string {
  return !!s && /^\d{4}-(0[1-9]|1[0-2])$/.test(s);
}

export function addMonths(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

export function monthRange(month: string) {
  return { start: dayRange(`${month}-01`).start, end: dayRange(`${addMonths(month, 1)}-01`).start };
}

// Минуты сна, попавшие в каждые сутки (сон через полночь делится между днями).
export function sleepByDay(entries: MonthEntry[], now: Date): Map<string, number> {
  const out = new Map<string, number>();
  for (const e of entries) {
    if (e.type !== "SLEEP") continue;
    const end = e.endAt ?? now;
    let key = dayKey(e.at);
    while (dayRange(key).start < end) {
      const { start, end: dayEnd } = dayRange(key);
      const from = Math.max(start.getTime(), e.at.getTime());
      const to = Math.min(dayEnd.getTime(), end.getTime());
      if (to > from) out.set(key, (out.get(key) ?? 0) + Math.round((to - from) / 60_000));
      key = addDays(key, 1);
    }
  }
  return out;
}

export function buildMonth(month: string, entries: MonthEntry[], now: Date, fever = 380): MonthView {
  const today = dayKey(now);
  const first = `${month}-01`;
  // Неделя начинается с понедельника.
  const weekday = (new Date(first + "T00:00:00Z").getUTCDay() + 6) % 7;
  let key = addDays(first, -weekday);

  const perDay = new Map<string, { max: number | null; count: number }>();
  for (const e of entries) {
    const k = dayKey(e.at);
    const cur = perDay.get(k) ?? { max: null, count: 0 };
    cur.count += 1;
    if (e.type === "TEMP" && e.tempTenths != null) cur.max = Math.max(cur.max ?? 0, e.tempTenths);
    perDay.set(k, cur);
  }

  const weeks: MonthCell[][] = [];
  do {
    const week: MonthCell[] = [];
    for (let i = 0; i < 7; i++) {
      const d = perDay.get(key);
      week.push({
        key,
        day: Number(key.slice(8)),
        inMonth: key.startsWith(month),
        isToday: key === today,
        future: key > today,
        maxTemp: d?.max ?? null,
        count: d?.count ?? 0,
      });
      key = addDays(key, 1);
    }
    weeks.push(week);
  } while (key.startsWith(month));

  const inMonth = [...perDay.entries()].filter(([k]) => k.startsWith(month));
  const sleep = [...sleepByDay(entries, now).entries()].filter(([k]) => k.startsWith(month) && k <= today);
  return {
    month,
    weeks,
    sickDays: inMonth.filter(([, v]) => (v.max ?? 0) >= fever).length,
    avgSleepMin: sleep.length ? Math.round(sleep.reduce((s, [, m]) => s + m, 0) / sleep.length) : null,
    medCount: entries.filter((e) => e.type === "MED" && dayKey(e.at).startsWith(month)).length,
  };
}
