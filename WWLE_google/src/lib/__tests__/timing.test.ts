import { describe, expect, it } from "vitest";
import { formatTiming, isFreeTextTiming, parseTiming } from "@/lib/timing";

describe("parseTiming", () => {
  it("parses a bare M/D against the reference year", () => {
    const date = parseTiming("6/30", 2026)!;
    expect([date.getFullYear(), date.getMonth() + 1, date.getDate()]).toEqual([2026, 6, 30]);
  });

  it("parses explicit two- and four-digit years", () => {
    expect(parseTiming("6/30/27")!.getFullYear()).toBe(2027);
    expect(parseTiming("6/30/2027")!.getFullYear()).toBe(2027);
  });

  it("parses ISO dates", () => {
    const date = parseTiming("2026-11-05")!;
    expect([date.getFullYear(), date.getMonth() + 1, date.getDate()]).toEqual([2026, 11, 5]);
  });

  it("returns null for free text and impossible dates", () => {
    expect(parseTiming("Ongoing")).toBeNull();
    expect(parseTiming("Q4")).toBeNull();
    expect(parseTiming("")).toBeNull();
    expect(parseTiming("2/30/2026")).toBeNull();
    expect(parseTiming("13/1")).toBeNull();
  });
});

describe("formatTiming", () => {
  it("formats as M/D without padding", () => {
    expect(formatTiming(new Date(2026, 5, 30))).toBe("6/30");
    expect(formatTiming(new Date(2026, 0, 5))).toBe("1/5");
  });

  it("round-trips through parseTiming", () => {
    expect(formatTiming(parseTiming("11/30", 2026)!)).toBe("11/30");
  });
});

describe("isFreeTextTiming", () => {
  it("flags only non-date, non-empty values", () => {
    expect(isFreeTextTiming("Ongoing")).toBe(true);
    expect(isFreeTextTiming("6/30")).toBe(false);
    expect(isFreeTextTiming("")).toBe(false);
  });
});
