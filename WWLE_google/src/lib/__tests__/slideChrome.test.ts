import { describe, expect, it } from "vitest";
import { copyrightLine, copyrightYear } from "@/components/slide/SlideChrome";

describe("copyrightYear", () => {
  it("reads the year from a quarter label", () => {
    expect(copyrightYear("Q3 2026")).toBe(2026);
    expect(copyrightYear("Q1 2027")).toBe(2027);
  });

  it("falls back to the current year when no label is present", () => {
    expect(copyrightYear(undefined)).toBe(new Date().getFullYear());
    expect(copyrightYear("")).toBe(new Date().getFullYear());
  });
});

describe("copyrightLine", () => {
  it("renders the full notice", () => {
    expect(copyrightLine("Q4 2026")).toBe("\u00A9 2026 The Wonderful Company");
  });
});
