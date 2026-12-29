/**
 * Combines the per-chunk answers into one list of initiatives.
 *
 * An initiative that runs across a chunk boundary comes back as two partial drafts; they
 * are joined only when they are next to each other and the titles match, so two genuinely
 * different initiatives are never merged.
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

const rowKey = (row: IntakeRow): string =>
  `${titleKey(row.description.text)}|${titleKey(row.timing.text)}`;

function pickField(a: IntakeField, b: IntakeField): IntakeField {
  if (!a.text) return b;
  if (!b.text || b.text === a.text) return a;
  // Both have text and they differ: keep the first, and flag it so a person decides.
  return { text: a.text, uncertain: [...new Set([...a.uncertain, a.text])].slice(0, 40) };
}

function mergeRows(a: IntakeRow[], b: IntakeRow[]): IntakeRow[] {
  const seen = new Set(a.map(rowKey));
  const merged = [...a];
  for (const row of b) {
    const key = rowKey(row);
    if (key !== "|" && seen.has(key)) continue;
    seen.add(key);
    merged.push(row);
  }
  return merged;
}

function mergeTwo(a: IntakeDraftPayload, b: IntakeDraftPayload): IntakeDraftPayload {
  return {
    ...a,
    sourceSlides: [...new Set([...(a.sourceSlides ?? []), ...(b.sourceSlides ?? [])])].sort(
      (x, y) => x - y,
    ),
    category: a.category || b.category,
    subgroup: a.subgroup || b.subgroup,
    leader: pickField(a.leader, b.leader),
    background: pickField(a.background, b.background),
    goal: pickField(a.goal, b.goal),
    pillarGoal: pickField(a.pillarGoal, b.pillarGoal),
    pillarKpis: pickField(a.pillarKpis, b.pillarKpis),
    methods: mergeRows(a.methods, b.methods),
    nextActions: mergeRows(a.nextActions, b.nextActions),
  };
}

export function mergeChunkResults(results: (DocumentChunkResponse | null)[]): MergedDocument {
  const initiatives: IntakeDraftPayload[] = [];
  const skipped = new Set<number>();
  const unplaced: string[] = [];

  for (const result of results) {
    if (!result) continue;
    result.skippedSlides.forEach((n) => skipped.add(n));
    result.unplaced.forEach((text) => text && !unplaced.includes(text) && unplaced.push(text));
    for (const draft of result.initiatives) {
      const last = initiatives[initiatives.length - 1];
      const key = titleKey(draft.title.text);
      if (last && key && key === titleKey(last.title.text)) {
        initiatives[initiatives.length - 1] = mergeTwo(last, draft);
      } else {
        initiatives.push(draft);
      }
    }
  }

  const used = new Set(initiatives.flatMap((d) => d.sourceSlides ?? []));
  return {
    initiatives,
    skippedSlides: [...skipped].filter((n) => !used.has(n)).sort((a, b) => a - b),
    unplaced,
  };
}
