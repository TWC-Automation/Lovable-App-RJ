/**
 * Cheap checks on what the AI returned, against the text it was given. They never change
 * the AI's wording; they only flag what a person should look at.
 */

import type { IntakeDraftPayload } from "@/lib/initiative-intake-prompt";
import type { DocumentChunk } from "./chunking";

const normalise = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[\u2010-\u2015\u2212]/g, "-")
    .replace(/\s+/g, " ")
    .trim();

/**
 * An initiative title is one line on the slide. If the returned title is not inside a single
 * source line, the model has probably glued neighbouring lines (such as the Statement under
 * the title) onto it, so the title is flagged as uncertain and must be confirmed.
 */
export function flagTitlesNotFromOneLine(
  initiatives: IntakeDraftPayload[],
  chunks: Pick<DocumentChunk, "text" | "images">[],
): IntakeDraftPayload[] {
  // Pages read from a picture have no source line to compare with, so they are not checked.
  const pictureSlides = new Set(chunks.flatMap((c) => (c.images ? c.images.map((i) => i.page) : [])));
  const lines = chunks.flatMap((c) => c.text.split("\n")).map(normalise).filter(Boolean);
  return initiatives.map((draft) => {
    const title = normalise(draft.title.text);
    const from = draft.sourceSlides ?? [];
    if (from.length > 0 && from.every((n) => pictureSlides.has(n))) return draft;
    if (!title || lines.some((line) => line.includes(title))) return draft;
    const raw = draft.title.text.trim();
    if (draft.title.uncertain.includes(raw)) return draft;
    return { ...draft, title: { ...draft.title, uncertain: [...draft.title.uncertain, raw] } };
  });
}
