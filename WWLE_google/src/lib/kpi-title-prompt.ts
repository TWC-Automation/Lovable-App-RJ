/**
 * Prompt construction for the KPI title suggestion endpoint.
 * Kept in its own module so the wording is unit-testable.
 */

export const TITLE_MAX_LENGTH = 80;

export const KPI_TITLE_PROMPT =
  "You are reading a chart image from a business review slide. It may be a handwritten sketch, " +
  "a photo of a whiteboard, or a screenshot of a chart. " +
  "Suggest a short KPI title for this chart, suitable as a slide heading. " +
  "Rules: read any handwritten or printed heading, axis labels, and units in the image and base the " +
  "title on them. If there is no legible heading, build the title from the axis labels and units " +
  '(for example "Physical Activity/Min. Per Day"). ' +
  'Use Title Case, keep it under 60 characters, do not prefix it with "KPI", do not add trailing ' +
  "punctuation, and do not add commentary or explanation. " +
  'Respond with JSON only, in the form {"title":"..."}. ' +
  'If nothing legible can be read from the image, respond with {"title":null}.';

/** Normalizes a model-proposed title: trims, strips a KPI prefix, quotes, and trailing punctuation. */
export function normalizeSuggestedTitle(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const cleaned = raw
    .trim()
    .replace(/^["'\s]+|["'\s]+$/g, "")
    .replace(/^kpi\s*[:·—-]\s*/i, "")
    .replace(/[.:;,]+$/, "")
    .trim();
  if (!cleaned || cleaned.toLowerCase() === "null") return null;
  return cleaned.slice(0, TITLE_MAX_LENGTH);
}
