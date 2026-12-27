import { describe, it, expect } from "vitest";
import { todayBangkok, isValidDateParam, toDateOnly } from "@/lib/date";
describe("date", () => {
  it("todayBangkok is Asia/Bangkok", () => {
    expect(todayBangkok(new Date("2026-12-27T16:30:00Z"))).toBe("2026-12-27");
    expect(todayBangkok(new Date("2026-12-27T17:30:00Z"))).toBe("2026-12-28");
  });
  it("isValidDateParam", () => {
    expect(isValidDateParam("2026-12-27")).toBe(true);
    expect(isValidDateParam("2026-13-01")).toBe(false);
    expect(isValidDateParam("27-12-2026")).toBe(false);
  });
  it("toDateOnly", () => expect(toDateOnly("2026-12-27").toISOString()).toBe("2026-12-27T00:00:00.000Z"));
});
