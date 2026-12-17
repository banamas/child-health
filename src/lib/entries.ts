import { z } from "zod";
import type { Dict } from "./i18n";

export const ENTRY_TYPES = ["TEMP", "MED", "SLEEP", "FOOD", "DIAPER", "STOOL", "SYMPTOM", "OTHER"] as const;
export type EntryTypeName = (typeof ENTRY_TYPES)[number];

export const AMOUNTS = ["all", "some", "none"] as const;
export const DIAPER_KINDS = ["wet", "dirty", "both"] as const;
export const STOOL_KINDS = ["liquid", "mushy", "normal", "hard"] as const;
export const SYMPTOMS = ["cough", "runny", "rash", "vomit", "ear", "lethargy", "crying", "appetite"] as const;

// Температура тела, которую имеет смысл записать: 34,0–42,5°.
export const TEMP_MIN = 340;
export const TEMP_MAX = 425;

const note = z.string().trim().max(500).optional();
const text = (max: number) => z.string().trim().min(1).max(max);

// То, что приходит из формы. Время задаёт сервер или форма правки.
export const entryInput = z.discriminatedUnion("type", [
  z.object({ type: z.literal("TEMP"), tempTenths: z.number().int().min(TEMP_MIN).max(TEMP_MAX), note }),
  z.object({ type: z.literal("MED"), medName: text(80), medDose: z.string().trim().max(40).optional(), note }),
  z.object({ type: z.literal("SLEEP"), note }),
  z.object({
    type: z.literal("FOOD"),
    items: z.array(text(40)).max(10).default([]),
    amount: z.enum(AMOUNTS).optional(),
    note,
  }),
  z.object({ type: z.literal("DIAPER"), kind: z.enum(DIAPER_KINDS), note }),
  z.object({ type: z.literal("STOOL"), kind: z.enum(STOOL_KINDS), note }),
  z.object({ type: z.literal("SYMPTOM"), list: z.array(z.enum(SYMPTOMS)).max(SYMPTOMS.length).default([]), note }),
  z.object({ type: z.literal("OTHER"), note: text(500) }),
]).refine((e) => e.type !== "SYMPTOM" || e.list.length > 0 || !!e.note, { message: "empty symptom" })
  .refine((e) => e.type !== "FOOD" || e.items.length > 0 || !!e.amount || !!e.note, { message: "empty food" });

export type EntryInput = z.infer<typeof entryInput>;

// Поля для базы данных из проверенного ввода.
export function toDbFields(e: EntryInput) {
  const base = { type: e.type, note: e.note || null, tempTenths: null as number | null, medName: null as string | null, medDose: null as string | null, data: undefined as { [key: string]: string | string[] | null } | undefined };
  switch (e.type) {
    case "TEMP": return { ...base, tempTenths: e.tempTenths };
    case "MED": return { ...base, medName: e.medName, medDose: e.medDose || null };
    case "FOOD": return { ...base, data: { items: e.items, amount: e.amount ?? null } };
    case "DIAPER":
    case "STOOL": return { ...base, data: { kind: e.kind } };
    case "SYMPTOM": return { ...base, data: { list: e.list } };
    default: return base;
  }
}

export type EntryView = {
  id: string;
  type: EntryTypeName;
  at: Date;
  endAt: Date | null;
  tempTenths: number | null;
  medName: string | null;
  medDose: string | null;
  data: unknown;
  note: string | null;
};

export function formatTemp(tenths: number): string {
  return (tenths / 10).toFixed(1).replace(".", ",") + "°";
}

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});

// Одна строка для ленты: «37,5°», «Парацетамол 150 мг», «Каша · всё».
export function entryTitle(e: EntryView, t: Dict, now: Date = new Date()): string {
  const d = obj(e.data);
  switch (e.type) {
    case "TEMP": return e.tempTenths != null ? formatTemp(e.tempTenths) : t.types.TEMP;
    case "MED": return [e.medName, e.medDose].filter(Boolean).join(" ") || t.types.MED;
    case "SLEEP": {
      const mins = Math.max(0, Math.round(((e.endAt ?? now).getTime() - e.at.getTime()) / 60_000));
      return `${t.types.SLEEP} · ${t.sleepFor(Math.floor(mins / 60), mins % 60)}`;
    }
    case "FOOD": {
      const items = Array.isArray(d.items) ? (d.items as string[]) : [];
      const amount = typeof d.amount === "string" && d.amount in t.amount ? t.amount[d.amount as keyof Dict["amount"]] : "";
      return [items.join(", ") || t.types.FOOD, amount].filter(Boolean).join(" · ");
    }
    case "DIAPER": {
      const k = d.kind as keyof Dict["diaper"];
      return `${t.types.DIAPER} · ${t.diaper[k] ?? ""}`;
    }
    case "STOOL": {
      const k = d.kind as keyof Dict["stool"];
      return `${t.types.STOOL} · ${t.stool[k] ?? ""}`;
    }
    case "SYMPTOM": {
      const list = Array.isArray(d.list) ? (d.list as (keyof Dict["symptoms"])[]) : [];
      const s = list.map((x) => t.symptoms[x]).filter(Boolean).join(", ");
      return s ? s[0].toUpperCase() + s.slice(1) : t.types.SYMPTOM;
    }
    case "OTHER": return e.note ?? t.types.OTHER;
  }
}
