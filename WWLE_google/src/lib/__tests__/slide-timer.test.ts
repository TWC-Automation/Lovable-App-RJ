import { describe, expect, it } from "vitest";
import { formatElapsed, timerColor } from "@/lib/slide-timer";

describe("timerColor", () => {
  it("is green before 2 minutes", () => {
    expect(timerColor(0)).toBe("green");
    expect(timerColor(119)).toBe("green");
  });
  it("is orange during the third minute", () => {
    expect(timerColor(120)).toBe("orange");
    expect(timerColor(179)).toBe("orange");
  });
  it("is red from 3 minutes on", () => {
    expect(timerColor(180)).toBe("red");
    expect(timerColor(600)).toBe("red");
  });
});

describe("formatElapsed", () => {
  it("formats minutes and seconds", () => {
    expect(formatElapsed(0)).toBe("0:00");
    expect(formatElapsed(102)).toBe("1:42");
    expect(formatElapsed(245)).toBe("4:05");
  });
});
