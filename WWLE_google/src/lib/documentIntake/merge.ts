/**
 * Combines the per-part answers into one list of initiatives, in order.
 *
 * Rules that keep the merge from losing or misplacing anything:
 * - Parts are concatenated in deck order; nothing is reordered.
 * - Two neighbouring drafts are joined only when they are clearly the same initiative: the
 *   same title (or no title, for a continuation) AND slides that overlap or follow on.
 *   Otherwise they stay separate drafts.
 * - When joined, every row of both drafts is kept. A row is dropped only if it is
 *   word-for-word identical (every column) to a row already in the first draft, which is
 *   what an overlap at a cut produces.
 * - When both drafts have different text for the same field, both texts are kept (joined)
 *   and flagged for the reviewer, never overwritten.
 */

import type {
  DocumentChunkResponse,
  IntakeDraftPayload,
  IntakeField,
  IntakeRow,
} from "@/lib/initiative-intake-prompt";

export interface MergedDocument {
  initiatives: IntakeDraftPayload[];
  /** Slides the AI said have no initiative content, minus any that ended up used. */
  skippedSlides: number[];
  unplaced: string[];
}

/** Title key for matching: case, punctuation and "(continued)" markers are ignored. */
export function titleKey(title: string): string {
  return title
    .toLowerCase()
    .replace(/\(?\b(?:continued|contd|cont)\b\.?\)?/g, " ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export const norm = (f: IntakeField): string => f.text.trim().replace(/\s+/g, " ").toLowerCase();

/** Every column, so only true duplicates match. */
const rowIdentity = (row: IntakeRow): string =>
  [row.description, row.owner, row.timing, row.controlItem, row.supportingMembers]
    .map(norm)
    .concat(row.status)
    .join("\u0001");

const union = (...lists: string[][]): string[] => [...new Set(lists.flat())];

/**
 * Keeps both texts when they differ, and flags the joined field so a person checks it.
 * `separator` is a line break for prose and a slash for short values like names.
 */
export function pickField(a: IntakeField, b: IntakeField, separator: string): IntakeField {
  const ta = a.text.trim();
  const tb = b.text.trim();
  const uncertain = union(a.uncertain, b.uncertain);
  if (!ta) return { text: tb, uncertain };
  if (!tb || ta === tb) return { text: ta, uncertain };
  // Long prose that merely contains the other text can safely stand for both. Short values
  // (names, dates) never get this shortcut: "Sam" inside "Samuel" may be two different people.
  if (separator === "\n") {
    if (ta.includes(tb)) return { text: ta, uncertain };
    if (tb.includes(ta)) return { text: tb, uncertain };
  }
  return { text: `${ta}${separator}${tb}`, uncertain: union(uncertain, [ta, tb]).slice(0, 40) };
}

/** Rows of `b` are appended after `a`, skipping only exact duplicates of a row in `a`. */
function mergeRows(a: IntakeRow[], b: IntakeRow[]): IntakeRow[] {
  const inFirst = new Set(a.map(rowIdentity));
  return [...a, ...b.filter((row) => !inFirst.has(rowIdentity(row)))];
}

export function mergeTwo(
  a: IntakeDraftPayload,
  b: IntakeDraftPayload,
  rows: (x: IntakeRow[], y: IntakeRow[]) => IntakeRow[] = mergeRows,
): IntakeDraftPayload {
  const sourceImages = [...new Set([...(a.sourceImages ?? []), ...(b.sourceImages ?? [])])].sort(
    (x, y) => x - y,
  );
  return {
    ...a,
    ...(sourceImages.length > 0 ? { sourceImages } : {}),
    // The KPI picture is cut from a photo, so keep whichever side has one.
    pillarKpiBox: a.pillarKpiBox ?? b.pillarKpiBox,
    sourceSlides: [...new Set([...(a.sourceSlides ?? []), ...(b.sourceSlides ?? [])])].sort(
      (x, y) => x - y,
    ),
    // Same initiative by construction, so keep the first title as written (not "…(continued)").
    title: a.title.text.trim() ? a.title : b.title,
    category: a.category || b.category,
    subgroup: a.subgroup || b.subgroup,
    leader: pickField(a.leader, b.leader, " / "),
    background: pickField(a.background, b.background, "\n"),
    goal: pickField(a.goal, b.goal, "\n"),
    pillarGoal: pickField(a.pillarGoal, b.pillarGoal, "\n"),
    pillarKpis: pickField(a.pillarKpis, b.pillarKpis, "\n"),
    methods: rows(a.methods, b.methods),
    nextActions: rows(a.nextActions, b.nextActions),
  };
}

/**
 * Whether `next` carries on the initiative `last`. Slides must overlap or follow on (or be
 * unknown), so two different initiatives that happen to share a title stay apart.
 */
export function continues(last: IntakeDraftPayload, next: IntakeDraftPayload): boolean {
  const lastSlides = last.sourceSlides ?? [];
  const nextSlides = next.sourceSlides ?? [];
  const slidesFit =
    lastSlides.length === 0 ||
    nextSlides.length === 0 ||
    Math.min(...nextSlides) <= Math.max(...lastSlides) + 1;
  if (!slidesFit) return false;

  const nextKey = titleKey(next.title.text);
  // A draft with no title is rows with nowhere to go: it belongs to the draft before it,
  // but only when they share a slide (it is the cut-off remainder of the same slide).
  if (!nextKey) {
    const shares =
      lastSlides.length === 0 || nextSlides.length === 0 || nextSlides.some((n) => lastSlides.includes(n));
    return shares;
  }
  return nextKey === titleKey(last.title.text);
}

export function mergeChunkResults(results: (DocumentChunkResponse | null | undefined)[]): MergedDocument {
  const initiatives: IntakeDraftPayload[] = [];
  const skipped = new Set<number>();
  const unplaced: string[] = [];

  for (const result of results) {
    if (!result) continue;
    result.skippedSlides.forEach((n) => skipped.add(n));
    result.unplaced.forEach((text) => text && !unplaced.includes(text) && unplaced.push(text));
    for (const draft of result.initiatives) {
      const last = initiatives[initiatives.length - 1];
      if (last && continues(last, draft)) initiatives[initiatives.length - 1] = mergeTwo(last, draft);
      else initiatives.push(draft);
    }
  }

  const used = new Set(initiatives.flatMap((d) => d.sourceSlides ?? []));
  return {
    initiatives,
    skippedSlides: [...skipped].filter((n) => !used.has(n)).sort((a, b) => a - b),
    unplaced,
  };
}
