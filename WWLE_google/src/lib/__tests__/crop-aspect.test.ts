import { describe, expect, it } from "vitest";
import {
  refitCropToAspect,
  WHOLE_IMAGE_CROP,
  ASPECT_VALUES,
  type PercentCrop,
} from "@/lib/crop-aspect";

const crop = (x: number, y: number, width: number, height: number): PercentCrop => ({
  unit: "%",
  x,
  y,
  width,
  height,
});

describe("refitCropToAspect", () => {
  it("leaves the crop alone when there is no aspect constraint", () => {
    const c = crop(10, 20, 50, 40);
    expect(refitCropToAspect(c, undefined, 1000, 800)).toEqual(c);
  });

  it("produces the requested pixel aspect ratio", () => {
    const out = refitCropToAspect(crop(0, 0, 100, 100), 16 / 9, 1000, 1000);
    const pxW = (out.width / 100) * 1000;
    const pxH = (out.height / 100) * 1000;
    expect(pxW / pxH).toBeCloseTo(16 / 9, 5);
  });

  it("keeps the selection centre in place", () => {
    const c = crop(20, 20, 40, 40);
    const out = refitCropToAspect(c, 4 / 3, 800, 800);
    expect(out.x + out.width / 2).toBeCloseTo(40, 5);
    expect(out.y + out.height / 2).toBeCloseTo(40, 5);
  });

  it("clamps the result inside the image", () => {
    const out = refitCropToAspect(crop(90, 90, 40, 40), 16 / 9, 1000, 1000);
    expect(out.x).toBeGreaterThanOrEqual(0);
    expect(out.y).toBeGreaterThanOrEqual(0);
    expect(out.x + out.width).toBeLessThanOrEqual(100.0001);
    expect(out.y + out.height).toBeLessThanOrEqual(100.0001);
  });

  it("never exceeds the image bounds for extreme ratios", () => {
    const out = refitCropToAspect(crop(0, 0, 100, 100), 16 / 9, 400, 1200);
    expect(out.width).toBeLessThanOrEqual(100.0001);
    expect(out.height).toBeLessThanOrEqual(100.0001);
  });

  it("exposes whole-image and free choices without a constraint", () => {
    expect(ASPECT_VALUES.free).toBeUndefined();
    expect(ASPECT_VALUES.whole).toBeUndefined();
    expect(WHOLE_IMAGE_CROP).toEqual({ unit: "%", x: 0, y: 0, width: 100, height: 100 });
  });
});
