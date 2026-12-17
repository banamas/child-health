import { describe, expect, it } from "vitest";
import { cardInput, formatKg, parseDecimal, parseMeasurement, parseVaccination } from "@/lib/card";

const now = new Date("2026-12-17T10:00:00Z");
const birth = "2025-10-01";

describe("medical card input", () => {
  it("parses the card and turns empty fields into null", () => {
    const r = cardInput.parse({ allergies: " ", bloodType: "", chronic: "Атопический дерматит", birthWeightG: "3 400", birthHeightCm: "52" });
    expect(r).toEqual({ allergies: null, bloodType: null, chronic: "Атопический дерматит", birthWeightG: 3400, birthHeightCm: 52 });
  });

  it("rejects impossible values and unknown blood types", () => {
    expect(cardInput.safeParse({ birthWeightG: "34000" }).success).toBe(false);
    expect(cardInput.safeParse({ bloodType: "V" }).success).toBe(false);
    expect(cardInput.safeParse({ bloodType: "II (A) Rh+" }).success).toBe(true);
  });

  it("reads decimals with comma or dot", () => {
    expect(parseDecimal("9,4")).toBe(9.4);
    expect(parseDecimal("76.5")).toBe(76.5);
    expect(parseDecimal("")).toBeNull();
    expect(parseDecimal("9кг")).toBeNaN();
  });

  it("accepts weight or height between birth and today", () => {
    expect(parseMeasurement({ date: "2026-12-01", weight: "9,4", height: "" }, birth, now)).toEqual({ date: "2026-12-01", weightG: 9400, heightCm: null });
    expect(parseMeasurement({ date: "2026-12-01", weight: "", height: "" }, birth, now)).toBeNull();
    expect(parseMeasurement({ date: "2026-12-30", weight: "9", height: "" }, birth, now)).toBeNull();
    expect(parseMeasurement({ date: "2025-09-01", weight: "9", height: "" }, birth, now)).toBeNull();
    expect(parseMeasurement({ date: "2026-12-01", weight: "94", height: "" }, birth, now)).toBeNull();
  });

  it("checks vaccinations", () => {
    expect(parseVaccination({ name: " АКДС ", date: "2026-01-10" }, birth, now)).toEqual({ name: "АКДС", date: "2026-01-10" });
    expect(parseVaccination({ name: "", date: "2026-01-10" }, birth, now)).toBeNull();
  });

  it("formats kilograms", () => {
    expect(formatKg(9400)).toBe("9,4");
    expect(formatKg(9450)).toBe("9,45");
    expect(formatKg(10000)).toBe("10,0");
  });
});
