import { describe, expect, it } from "vitest";

import { nextFontSize, type FitBounds } from "@/lib/fitFontSize";

const MIN = 11;
const MAX = 40;

/** Simulates content whose height is linear in font size. */
function runSearch(pxPerFontPx: number, available: number, start = MAX) {
  let fontSize = start;
  let bounds: FitBounds = { lo: 0, hi: null };
  let settled = false;
  let iterations = 0;
  while (!settled && iterations < 60) {
    const step = nextFontSize({
      current: fontSize,
      layout: fontSize * pxPerFontPx,
      available,
      bounds,
      min: MIN,
      max: MAX,
    });
    fontSize = step.fontSize;
    bounds = step.bounds;
    settled = step.settled;
    iterations += 1;
  }
  return { fontSize, iterations, settled };
}

describe("nextFontSize", () => {
  it("grows when content fits with room to spare", () => {
    const step = nextFontSize({
      current: 16,
      layout: 300,
      available: 600,
      bounds: { lo: 0, hi: null },
      min: MIN,
      max: MAX,
    });
    expect(step.fontSize).toBeGreaterThan(16);
    expect(step.settled).toBe(false);
    expect(step.bounds.lo).toBe(16);
  });

  it("shrinks when content overflows and records the upper bound", () => {
    const step = nextFontSize({
      current: 30,
      layout: 900,
      available: 600,
      bounds: { lo: 0, hi: null },
      min: MIN,
      max: MAX,
    });
    expect(step.fontSize).toBeLessThan(30);
    expect(step.bounds.hi).toBe(30);
    expect(step.overflow).toBe(300);
  });

  it("settles at the ceiling when even the largest size fits", () => {
    const step = nextFontSize({
      current: MAX,
      layout: 100,
      available: 600,
      bounds: { lo: 0, hi: null },
      min: MIN,
      max: MAX,
    });
    expect(step.fontSize).toBe(MAX);
    expect(step.settled).toBe(true);
  });

  it("settles at the floor when the smallest size still overflows", () => {
    const step = nextFontSize({
      current: MIN,
      layout: 900,
      available: 100,
      bounds: { lo: 0, hi: 12 },
      min: MIN,
      max: MAX,
    });
    expect(step.fontSize).toBe(MIN);
    expect(step.settled).toBe(true);
  });

  it("converges on the largest fitting size within tolerance", () => {
    // 25 layout px per font px, 600px budget -> ideal font size is 24.
    const { fontSize, settled, iterations } = runSearch(25, 600);
    expect(settled).toBe(true);
    expect(fontSize).toBeGreaterThan(23.5);
    expect(fontSize).toBeLessThanOrEqual(24.01);
    expect(iterations).toBeLessThan(30);
  });

  it("grows a sparse slide up to the ceiling", () => {
    const { fontSize, settled } = runSearch(5, 600, 14);
    expect(settled).toBe(true);
    expect(fontSize).toBe(MAX);
  });
});
