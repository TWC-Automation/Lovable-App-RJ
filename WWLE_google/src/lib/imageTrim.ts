/**
 * Removes the white padding and the leftover PowerPoint chart frame from an
 * uploaded KPI chart image.
 *
 * The chart screenshots that owners paste in come out of PowerPoint with a
 * thin plot-area border and a lot of white padding. Cropping through that
 * border leaves stray hairline fragments along the edges of the slide image,
 * which read as a "chopped up" frame around the chart.
 *
 * The logic is intentionally pure and pixel-based so it can be unit tested
 * without a browser.
 */

export interface TrimBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PixelData {
  /** RGBA pixels, 4 bytes per pixel, row-major. */
  data: Uint8ClampedArray | Uint8Array | number[];
  width: number;
  height: number;
}

/** Channel value at or above which a pixel counts as background white. */
const WHITE_THRESHOLD = 246;
/** Alpha below which a pixel counts as background (transparent). */
const ALPHA_THRESHOLD = 8;
/** A row/column this densely filled looks like a drawn frame line. */
const LINE_DENSITY = 0.6;
/** A row/column this sparsely filled counts as empty. */
const EMPTY_DENSITY = 0.15;
/** Frame lines are hairlines; never strip more than this many rows per edge. */
const MAX_HAIRLINE = 3;

function isContentPixel(d: PixelData["data"], index: number): boolean {
  const a = d[index + 3];
  if (a < ALPHA_THRESHOLD) return false;
  return (
    d[index] < WHITE_THRESHOLD || d[index + 1] < WHITE_THRESHOLD || d[index + 2] < WHITE_THRESHOLD
  );
}

function rowDensity(img: PixelData, y: number, x0: number, x1: number): number {
  let filled = 0;
  for (let x = x0; x <= x1; x++) {
    if (isContentPixel(img.data, (y * img.width + x) * 4)) filled++;
  }
  return filled / Math.max(1, x1 - x0 + 1);
}

function columnDensity(img: PixelData, x: number, y0: number, y1: number): number {
  let filled = 0;
  for (let y = y0; y <= y1; y++) {
    if (isContentPixel(img.data, (y * img.width + x) * 4)) filled++;
  }
  return filled / Math.max(1, y1 - y0 + 1);
}

/**
 * Bounding box of non-white content, with thin frame hairlines that sit on the
 * outer edge removed. Returns the full image box when nothing is trimmable.
 */
export function computeTrimBox(img: PixelData): TrimBox {
  const full: TrimBox = { x: 0, y: 0, width: img.width, height: img.height };
  if (img.width <= 0 || img.height <= 0) return full;

  let minX = img.width;
  let minY = img.height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < img.width; x++) {
      if (!isContentPixel(img.data, (y * img.width + x) * 4)) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  // Fully blank image: leave it alone.
  if (maxX < 0 || maxY < 0) return full;

  // Strip hairline frame edges: a dense outer line followed by empty space.
  for (let i = 0; i < MAX_HAIRLINE && minY + 1 < maxY; i++) {
    if (rowDensity(img, minY, minX, maxX) < LINE_DENSITY) break;
    if (rowDensity(img, minY + 1, minX, maxX) > EMPTY_DENSITY) break;
    minY += 1;
  }
  for (let i = 0; i < MAX_HAIRLINE && maxY - 1 > minY; i++) {
    if (rowDensity(img, maxY, minX, maxX) < LINE_DENSITY) break;
    if (rowDensity(img, maxY - 1, minX, maxX) > EMPTY_DENSITY) break;
    maxY -= 1;
  }
  for (let i = 0; i < MAX_HAIRLINE && minX + 1 < maxX; i++) {
    if (columnDensity(img, minX, minY, maxY) < LINE_DENSITY) break;
    if (columnDensity(img, minX + 1, minY, maxY) > EMPTY_DENSITY) break;
    minX += 1;
  }
  for (let i = 0; i < MAX_HAIRLINE && maxX - 1 > minX; i++) {
    if (columnDensity(img, maxX, minY, maxY) < LINE_DENSITY) break;
    if (columnDensity(img, maxX - 1, minY, maxY) > EMPTY_DENSITY) break;
    maxX -= 1;
  }

  const box: TrimBox = { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 };
  if (box.width < 8 || box.height < 8) return full;
  return box;
}

/** Trims a canvas in place-ish: returns a new canvas holding only the content box. */
export function trimCanvas(canvas: HTMLCanvasElement): HTMLCanvasElement {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return canvas;
  let box: TrimBox;
  try {
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
    box = computeTrimBox({ data: pixels.data, width: pixels.width, height: pixels.height });
  } catch (err) {
    // Tainted canvas (cross-origin source) — leave the image untouched.
    console.error("Could not analyse chart image for trimming", err);
    return canvas;
  }
  if (box.x === 0 && box.y === 0 && box.width === canvas.width && box.height === canvas.height) {
    return canvas;
  }
  const out = document.createElement("canvas");
  out.width = box.width;
  out.height = box.height;
  const outCtx = out.getContext("2d");
  if (!outCtx) return canvas;
  outCtx.fillStyle = "#ffffff";
  outCtx.fillRect(0, 0, box.width, box.height);
  outCtx.drawImage(canvas, box.x, box.y, box.width, box.height, 0, 0, box.width, box.height);
  return out;
}

/** Loads a blob into a canvas, trims its edges and re-encodes it as PNG. */
export async function trimImageBlob(blob: Blob): Promise<Blob> {
  const url = URL.createObjectURL(blob);
  try {
    const img = await loadImage(url);
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return blob;
    ctx.drawImage(img, 0, 0);
    const trimmed = trimCanvas(canvas);
    if (trimmed === canvas) return blob;
    return await canvasToPng(trimmed);
  } catch (err) {
    console.error("Failed to trim chart image", err);
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to load image"));
    img.src = src;
  });
}

export function canvasToPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Failed to encode image"))),
      "image/png",
    );
  });
}
