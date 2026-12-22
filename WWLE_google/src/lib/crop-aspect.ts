/**
 * Pure helpers for the KPI crop dialog aspect control.
 *
 * KPI images are letterboxed inside the green slide frame, so any aspect ratio
 * is safe to save. These helpers keep the current selection's position when the
 * user switches between Free / Whole image / 16:9 / 4:3.
 */

export interface PercentCrop {
  unit: "%";
  x: number;
  y: number;
  width: number;
  height: number;
}

export type AspectChoice = "free" | "whole" | "16:9" | "4:3";

export const ASPECT_VALUES: Record<AspectChoice, number | undefined> = {
  free: undefined,
  whole: undefined,
  "16:9": 16 / 9,
  "4:3": 4 / 3,
};

export const WHOLE_IMAGE_CROP: PercentCrop = { unit: "%", x: 0, y: 0, width: 100, height: 100 };

/**
 * Re-fits a percentage crop to the given pixel aspect ratio, keeping its centre
 * where it is and clamping the result inside the image.
 *
 * @param current selection in percentages of the displayed image
 * @param aspect target width / height in pixels, or undefined for no constraint
 * @param imageWidth displayed image width in px
 * @param imageHeight displayed image height in px
 */
export function refitCropToAspect(
  current: PercentCrop,
  aspect: number | undefined,
  imageWidth: number,
  imageHeight: number,
): PercentCrop {
  if (!aspect || imageWidth <= 0 || imageHeight <= 0) return clampCrop(current);

  const centerX = current.x + current.width / 2;
  const centerY = current.y + current.height / 2;

  // Convert the current selection to pixels, fit the aspect box inside it,
  // then grow it back to the largest box that still fits the image.
  const pxW = (current.width / 100) * imageWidth;
  const pxH = (current.height / 100) * imageHeight;
  let outW = pxW;
  let outH = outW / aspect;
  if (outH > pxH) {
    outH = pxH;
    outW = outH * aspect;
  }

  const maxW = Math.min(imageWidth, imageHeight * aspect);
  const maxH = maxW / aspect;
  if (outW > maxW) {
    outW = maxW;
    outH = maxH;
  }

  return clampCrop({
    unit: "%",
    width: (outW / imageWidth) * 100,
    height: (outH / imageHeight) * 100,
    x: centerX - (outW / imageWidth) * 50,
    y: centerY - (outH / imageHeight) * 50,
  });
}

function clampCrop(crop: PercentCrop): PercentCrop {
  const width = Math.min(100, Math.max(1, crop.width));
  const height = Math.min(100, Math.max(1, crop.height));
  return {
    unit: "%",
    width,
    height,
    x: Math.min(100 - width, Math.max(0, crop.x)),
    y: Math.min(100 - height, Math.max(0, crop.y)),
  };
}
