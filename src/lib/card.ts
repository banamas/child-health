import { z } from "zod";
import { dayKey, isDayKey } from "./time";

export const BLOOD_TYPES = ["I (0) Rh+", "I (0) Rh−", "II (A) Rh+", "II (A) Rh−", "III (B) Rh+", "III (B) Rh−", "IV (AB) Rh+", "IV (AB) Rh−"] as const;

const optText = (max: number) =>
  z.preprocess((v) => (typeof v === "string" && v.trim() ? v.trim() : null), z.string().max(max).nullable());
const optInt = (min: number, max: number) =>
  z.preprocess((v) => (typeof v === "string" && v.trim() ? Number(v.replace(/\s/g, "")) : null), z.number().int().min(min).max(max).nullable());

export const cardInput = z.object({
  allergies: optText(200),
  bloodType: z.preprocess((v) => (v ? v : null), z.enum(BLOOD_TYPES).nullable()),
  chronic: optText(300),
  birthWeightG: optInt(300, 7000),
  birthHeightCm: optInt(20, 70),
});

// "9,4" или "9.4" → число; пусто → null; мусор → NaN.
export function parseDecimal(v: unknown): number | null {
  if (typeof v !== "string" || !v.trim()) return null;
  const s = v.trim().replace(",", ".");
  return /^\d{1,3}(\.\d{1,2})?$/.test(s) ? Number(s) : NaN;
}

function pastDate(v: unknown, today: string, birth?: string) {
  return typeof v === "string" && isDayKey(v) && v <= today && (!birth || v >= birth) ? v : null;
}

export function parseMeasurement(form: { date: unknown; weight: unknown; height: unknown }, birth: string, now = new Date()) {
  const date = pastDate(form.date, dayKey(now), birth);
  const kg = parseDecimal(form.weight);
  const cm = parseDecimal(form.height);
  const weightG = kg === null ? null : Math.round(kg * 1000);
  const heightCm = cm === null ? null : Math.round(cm * 10) / 10;
  const badW = weightG !== null && !(weightG >= 500 && weightG <= 30000);
  const badH = heightCm !== null && !(heightCm >= 30 && heightCm <= 130);
  if (!date || badW || badH || (weightG === null && heightCm === null)) return null;
  return { date, weightG, heightCm };
}

export function parseVaccination(form: { name: unknown; date: unknown }, birth: string, now = new Date()) {
  const name = typeof form.name === "string" ? form.name.trim() : "";
  const date = pastDate(form.date, dayKey(now), birth);
  if (!name || name.length > 80 || !date) return null;
  return { name, date };
}

export function formatKg(g: number) {
  return (g / 1000).toFixed(g % 100 === 0 ? 1 : 2).replace(".", ",").replace(/,(\d)0$/, ",$1");
}
export const formatCm = (cm: number) => String(cm).replace(".", ",");
export const formatDay = (d: Date) => d.toISOString().slice(0, 10).split("-").reverse().join(".");
