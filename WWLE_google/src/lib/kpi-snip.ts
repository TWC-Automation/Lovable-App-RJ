/**
 * Turns a saved Pillar KPI snip (source photo + box) into an image the
 * template exporters can embed. Cropping happens in the browser, so no extra
 * files are stored.
 */

import type { KpiSnip } from "@/lib/initiativeIntake";
import { signedIntakeUrl } from "@/lib/intakeImages";
import type { PillarSheet, SheetImage } from "@/lib/template-sheet/build";

const MAX_EDGE = 1400;

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not load the source photo"));
    img.src = url;
  });
}

/** Pixel rectangle for a fractional box, clamped to the image. */
export function boxToPixels(
  box: KpiSnip["box"],
  width: number,
  height: number,
): { sx: number; sy: number; sw: number; sh: number } {
  const sx = Math.round(Math.min(1, Math.max(0, box.x)) * width);
  const sy = Math.round(Math.min(1, Math.max(0, box.y)) * height);
  const sw = Math.max(1, Math.min(width - sx, Math.round(box.w * width)));
  const sh = Math.max(1, Math.min(height - sy, Math.round(box.h * height)));
  return { sx, sy, sw, sh };
}

/** Resolves an intake path to a viewable URL; defaults to the admin-side signer. */
export type UrlResolver = (path: string) => Promise<string | null>;

export async function renderSnip(
  snip: KpiSnip,
  resolveUrl: UrlResolver = signedIntakeUrl,
): Promise<SheetImage | null> {
  const url = await resolveUrl(snip.sourcePath);
  if (!url) return null;
  const img = await loadImage(url);
  const { sx, sy, sw, sh } = boxToPixels(snip.box, img.naturalWidth, img.naturalHeight);
  const scale = Math.min(1, MAX_EDGE / Math.max(sw, sh));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(sw * scale);
  canvas.height = Math.round(sh * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  return { dataUrl: canvas.toDataURL("image/png"), width: canvas.width, height: canvas.height };
}

/** Resolves each sheet's snip source into an embeddable image. Failures fall back to text only. */
export async function attachKpiSnips(
  sheets: PillarSheet[],
  resolveUrl: UrlResolver = signedIntakeUrl,
): Promise<PillarSheet[]> {
  return Promise.all(
    sheets.map(async (sheet) => {
      if (!sheet.kpiSnipSource) return sheet;
      try {
        const image = await renderSnip(sheet.kpiSnipSource, resolveUrl);
        return image ? { ...sheet, kpiImage: image } : sheet;
      } catch (err) {
        console.error("Pillar KPI snip skipped", err);
        return sheet;
      }
    }),
  );
}
