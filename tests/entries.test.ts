import { describe, expect, it } from "vitest";
import { entryInput, entryTitle, formatTemp, toDbFields, type EntryView } from "@/lib/entries";
import { dict } from "@/lib/i18n";

const ru = dict("ru");
const kk = dict("kk");
const view = (v: Partial<EntryView>): EntryView => ({
  id: "1", type: "OTHER", at: new Date("2026-12-17T04:00:00Z"), endAt: null,
  tempTenths: null, medName: null, medDose: null, data: null, note: null, ...v,
});

describe("entry validation", () => {
  it("accepts a temperature in range", () => {
    expect(entryInput.safeParse({ type: "TEMP", tempTenths: 375 }).success).toBe(true);
  });
  it("rejects impossible temperatures", () => {
    expect(entryInput.safeParse({ type: "TEMP", tempTenths: 600 }).success).toBe(false);
    expect(entryInput.safeParse({ type: "TEMP", tempTenths: 37.5 }).success).toBe(false);
  });
  it("needs a medicine name", () => {
    expect(entryInput.safeParse({ type: "MED", medName: "  " }).success).toBe(false);
  });
  it("rejects an empty symptom and empty other", () => {
    expect(entryInput.safeParse({ type: "SYMPTOM", list: [] }).success).toBe(false);
    expect(entryInput.safeParse({ type: "OTHER", note: "" }).success).toBe(false);
  });
  it("rejects unknown kinds", () => {
    expect(entryInput.safeParse({ type: "STOOL", kind: "green" }).success).toBe(false);
  });
  it("maps food to stored fields", () => {
    const p = entryInput.parse({ type: "FOOD", items: ["Каша"], amount: "some" });
    expect(toDbFields(p)).toMatchObject({ type: "FOOD", data: { items: ["Каша"], amount: "some" } });
  });
});

describe("entry titles", () => {
  it("formats temperature with a comma", () => expect(formatTemp(389)).toBe("38,9°"));
  it("shows medicine with dose", () =>
    expect(entryTitle(view({ type: "MED", medName: "Парацетамол", medDose: "150 мг" }), ru)).toBe("Парацетамол 150 мг"));
  it("shows sleep duration", () =>
    expect(entryTitle(view({ type: "SLEEP", endAt: new Date("2026-12-17T05:30:00Z") }), ru)).toBe("Сон · 1 ч 30 мин"));
  it("translates symptoms to Kazakh", () =>
    expect(entryTitle(view({ type: "SYMPTOM", data: { list: ["cough", "runny"] } }), kk)).toBe("Жөтел, тұмау"));
  it("shows food items and amount", () =>
    expect(entryTitle(view({ type: "FOOD", data: { items: ["Каша"], amount: "all" } }), ru)).toBe("Каша · всё"));
});
