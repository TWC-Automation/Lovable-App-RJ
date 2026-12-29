/**
 * Brings the drafts read from photos and the drafts read from decks together into one set.
 *
 * The same initiative can appear in both (a photo of the planning sheet and the finished
 * deck). Drafts that are clearly the same initiative are joined with the lossless merge:
 * every row from both is kept, and when the two disagree about a field both texts are kept
 * and flagged for the reviewer. Drafts that match nothing stay separate, so nothing is lost
 * and nothing is attached to the wrong initiative on a guess.
 */

import type { IntakeDraftPayload } from "@/lib/initiative-intake-prompt";
import { mergeTwo, titleKey } from "./merge";

export interface SourceDocRef {
  id: string;
  name: string;
  /** 1-based slide numbers the draft was read from. */
  slides: number[];
}

export interface CombinedDraft {
  payload: IntakeDraftPayload;
  /** The deck this draft was read from, if any. */
  doc: SourceDocRef | null;
  /** True when a photo contributed to this draft (so its source pictures are valid). */
  fromImages: boolean;
}

/** A shorter title must be at least this long to count as "contained" in a longer one. */
const MIN_CONTAINED_CHARS = 8;

/** Same initiative: equal titles, or one title wholly inside the other ("PHIL#1 – X" vs "X"). */
export function sameInitiative(a: string, b: string): boolean {
  const ka = titleKey(a);
  const kb = titleKey(b);
  if (!ka || !kb) return false;
  if (ka === kb) return true;
  const [short, long] = ka.length <= kb.length ? [ka, kb] : [kb, ka];
  return short.length >= MIN_CONTAINED_CHARS && long.includes(short);
}

export function combineSources(
  deckDrafts: { payload: IntakeDraftPayload; doc: SourceDocRef }[],
  imagePayloads: IntakeDraftPayload[],
): CombinedDraft[] {
  const combined: CombinedDraft[] = deckDrafts.map((d) => ({
    payload: d.payload,
    doc: d.doc,
    fromImages: false,
  }));
  const matchedByImage = new Set<number>();

  for (const image of imagePayloads) {
    const at = combined.findIndex(
      (c, i) => !matchedByImage.has(i) && c.doc !== null && sameInitiative(c.payload.title.text, image.title.text),
    );
    if (at === -1) {
      combined.push({ payload: image, doc: null, fromImages: true });
      continue;
    }
    matchedByImage.add(at);
    combined[at] = {
      ...combined[at],
      payload: mergeTwo(combined[at].payload, image),
      fromImages: true,
    };
  }
  return combined;
}
