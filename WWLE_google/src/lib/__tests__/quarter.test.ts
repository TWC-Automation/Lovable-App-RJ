import { describe, expect, it } from "vitest";
import { nextQuarter, quarterLabel } from "@/lib/quarter";

describe("nextQuarter", () => {
  it("advances within the same year", () => {
    expect(nextQuarter({ quarter: 2, year: 2026 })).toEqual({ quarter: 3, year: 2026 });
  });

  it("rolls over from Q4 into the next year", () => {
    expect(nextQuarter({ quarter: 4, year: 2026 })).toEqual({ quarter: 1, year: 2027 });
  });
});

describe("quarterLabel", () => {
  it("formats as Qn YYYY", () => {
    expect(quarterLabel({ quarter: 2, year: 2026 })).toBe("Q2 2026");
  });
});
