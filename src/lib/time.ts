// Казахстан с 1 марта 2024 года живёт в одном часовом поясе UTC+5.
export const KZ_OFFSET_MIN = 5 * 60;
const MS_DAY = 24 * 60 * 60 * 1000;
const shift = (d: Date) => new Date(d.getTime() + KZ_OFFSET_MIN * 60_000);

// Дата → "2026-12-17" по времени Казахстана.
export function dayKey(d: Date): string {
  return shift(d).toISOString().slice(0, 10);
}

export function isDayKey(s: string | undefined | null): s is string {
  return !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s + "T00:00:00Z"));
}

// Начало и конец суток (по Казахстану) в UTC.
export function dayRange(key: string): { start: Date; end: Date } {
  const start = new Date(Date.parse(key + "T00:00:00Z") - KZ_OFFSET_MIN * 60_000);
  return { start, end: new Date(start.getTime() + MS_DAY) };
}

export function addDays(key: string, n: number): string {
  return new Date(Date.parse(key + "T00:00:00Z") + n * MS_DAY).toISOString().slice(0, 10);
}

// "09:10" по времени Казахстана.
export function timeOf(d: Date): string {
  return shift(d).toISOString().slice(11, 16);
}

// День + "HH:MM" по Казахстану → момент в UTC.
export function atLocal(key: string, hhmm: string): Date | null {
  const m = /^(\d{2}):(\d{2})$/.exec(hhmm);
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return null;
  return new Date(dayRange(key).start.getTime() + (Number(m[1]) * 60 + Number(m[2])) * 60_000);
}

// Возраст для шапки: { years, months }.
export function ageOf(birth: Date, now: Date): { years: number; months: number } {
  const b = shift(birth), n = shift(now);
  let months = (n.getUTCFullYear() - b.getUTCFullYear()) * 12 + (n.getUTCMonth() - b.getUTCMonth());
  if (n.getUTCDate() < b.getUTCDate()) months -= 1;
  months = Math.max(0, months);
  return { years: Math.floor(months / 12), months: months % 12 };
}
