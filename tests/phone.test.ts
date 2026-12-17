import { describe, expect, it } from "vitest";
import { formatKzPhone, normalizeKzPhone } from "@/lib/phone";

describe("normalizeKzPhone", () => {
  it.each([
    ["+7 701 123 45 67", "+77011234567"],
    ["87011234567", "+77011234567"],
    ["7011234567", "+77011234567"],
    ["+7 (707) 000-11-22", "+77070001122"],
  ])("%s → %s", (input, out) => expect(normalizeKzPhone(input)).toBe(out));

  it.each(["", "123", "+7 495 123 45 67", "+380501234567", "+770112345678"])("rejects %s", (input) =>
    expect(normalizeKzPhone(input)).toBeNull(),
  );

  it("formats for display", () => expect(formatKzPhone("+77011234567")).toBe("+7 701 123 45 67"));
});
