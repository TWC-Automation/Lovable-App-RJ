/**
 * Brings the drafts read from photos and the drafts read from decks together into one set.
 *
 * The same initiative can appear in both (a photo of the planning sheet and the finished
 * deck). Drafts that are clearly the same initiative are joined with the lossless merge:
 * every row from both is kept, and when the two disagree about a field both texts are kept
 * and flagged for the reviewer. Drafts that match nothing stay separate, so nothing is lost
 * and nothing is attached to the wrong initiative on a guess.
 */

import type { IntakeDraftPayload, IntakeRow } from "@/lib/initiative-intake-prompt";
import { mergeTwo, norm, pickField, titleKey } from "./merge";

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

/** One row seen in two sources: fill blanks from the other, keep both texts when they differ. */
function mergeRow(a: IntakeRow, b: IntakeRow): IntakeRow {
  const status = a.status === "none" ? b.status : a.status;
  const statusClash = a.status !== "none" && b.status !== "none" && a.status !== b.status;
  const description = statusClash
    ? // the row keeps the first source's status; flagging the row asks the reviewer to confirm it
      { ...a.description, uncertain: [...new Set([...a.description.uncertain, a.description.text])] }
    : a.description;
  return {
    ...a,
    description,
    owner: pickField(a.owner, b.owner, " / "),
    timing: pickField(a.timing, b.timing, " / "),
    controlItem: pickField(a.controlItem, b.controlItem, " / "),
    supportingMembers: pickField(a.supportingMembers, b.supportingMembers, " / "),
    status,
  };
}

/**
 * Rows of a photo and a deck for the same initiative: a method with the same description is
 * the same row (fields merged); every other row of either source is kept.
 */
export function mergeSourceRows(deckRows: IntakeRow[], photoRows: IntakeRow[]): IntakeRow[] {
  const out = [...deckRows];
  const matched = new Set<number>();
  for (const row of photoRows) {
    const key = norm(row.description);
    const at = key ? deckRows.findIndex((r, i) => !matched.has(i) && norm(r.description) === key) : -1;
    if (at === -1) {
      out.push(row);
    } else {
      matched.add(at);
      out[at] = mergeRow(out[at], row);
    }
  }
  return out;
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
      payload: mergeTwo(combined[at].payload, image, mergeSourceRows),
      fromImages: true,
    };
  }
  return combined;
}
