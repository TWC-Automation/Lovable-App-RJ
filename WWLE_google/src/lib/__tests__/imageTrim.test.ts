import { describe, expect, it } from "vitest";
import { computeTrimBox, type PixelData } from "@/lib/imageTrim";

function blank(width: number, height: number): PixelData {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = 255;
    data[i + 1] = 255;
    data[i + 2] = 255;
    data[i + 3] = 255;
  }
  return { data, width, height };
}

function set(img: PixelData, x: number, y: number) {
  const i = (y * img.width + x) * 4;
  img.data[i] = 0;
  img.data[i + 1] = 0;
  img.data[i + 2] = 0;
  img.data[i + 3] = 255;
}

function fillRect(img: PixelData, x0: number, y0: number, x1: number, y1: number) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(img, x, y);
}

function strokeRect(img: PixelData, x0: number, y0: number, x1: number, y1: number) {
  for (let x = x0; x <= x1; x++) {
    set(img, x, y0);
    set(img, x, y1);
  }
  for (let y = y0; y <= y1; y++) {
    set(img, x0, y);
    set(img, x1, y);
  }
}

describe("computeTrimBox", () => {
  it("keeps a fully blank image untouched", () => {
    expect(computeTrimBox(blank(20, 20))).toEqual({ x: 0, y: 0, width: 20, height: 20 });
  });

  it("trims white padding down to the content box", () => {
    const img = blank(40, 40);
    fillRect(img, 10, 12, 29, 27);
    expect(computeTrimBox(img)).toEqual({ x: 10, y: 12, width: 20, height: 16 });
  });

  it("removes a hairline frame around the content", () => {
    const img = blank(40, 40);
    strokeRect(img, 5, 5, 34, 34);
    fillRect(img, 15, 15, 24, 24);
    const box = computeTrimBox(img);
    expect(box).toEqual({ x: 6, y: 6, width: 28, height: 28 });
  });

  it("does not trim more than the hairline allowance", () => {
    const img = blank(40, 40);
    fillRect(img, 4, 4, 35, 35);
    expect(computeTrimBox(img)).toEqual({ x: 4, y: 4, width: 32, height: 32 });
  });

  it("ignores results that would collapse the image", () => {
    const img = blank(40, 40);
    fillRect(img, 20, 20, 22, 22);
    expect(computeTrimBox(img)).toEqual({ x: 0, y: 0, width: 40, height: 40 });
  });
});
