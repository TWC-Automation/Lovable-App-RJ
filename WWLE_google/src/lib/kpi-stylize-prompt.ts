/**
 * Prompt construction for the KPI chart stylize endpoint.
 * Kept in its own module so the wording is unit-testable.
 */

const BRAND_RULES =
  "Requirements: pure white background, no drop shadows, no gradients, no clutter. " +
  "Use The Wonderful Company brand green (#046A38) as the primary series color and a bold black (#111) as the goal/reference series when present. " +
  "Axes and text: solid black, bold sans-serif (Nunito Sans style), clearly legible. " +
  "Keep the exact same data shape, axis labels, category names, numeric values, and units as the source image. " +
  "Do not invent new data points. Remove any watermarks, gridline clutter, and background patterns. " +
  "Return a single clean chart image only — no captions or extra elements.";

export const FEEDBACK_MAX_LENGTH = 500;

/**
 * Builds the instruction sent to the image model.
 * Without feedback the source image is restyled from scratch; with feedback the
 * supplied image is kept as-is and only the requested change is applied.
 */
export function buildStylizePrompt(feedback?: string | null): string {
  const trimmed = (feedback ?? "").trim();
  if (!trimmed) {
    return (
      "Redraw this chart as a clean, minimal presentation chart in The Wonderful Company brand style. " +
      BRAND_RULES
    );
  }
  return (
    "This chart is already in The Wonderful Company presentation style. " +
    "Keep the layout, styling, and all data exactly as they are, and apply only this requested change: " +
    `"${trimmed.slice(0, FEEDBACK_MAX_LENGTH)}". ` +
    "Change nothing else. " +
    BRAND_RULES
  );
}
