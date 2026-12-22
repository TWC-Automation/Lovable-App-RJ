import { CATEGORIES, orderCategoryInitiatives, type Initiative } from "@/lib/initiatives/model";

export type DeckEntry =
  | { kind: "cover"; id: string }
  | { kind: "divider"; id: string; sectionName: string }
  | {
      kind: "summary";
      id: string;
      sectionName: string;
      categoryName: string;
      initiatives: Initiative[];
    }
  | {
      kind: "initiative";
      id: string;
      initiative: Initiative;
      initiativeIndex: number;
    };

export interface DeckOptions {
  /** Include a Pillar Scorecard slide after each divider. Defaults to true. */
  includeSummaries?: boolean;
}

/** Builds the canonical sequence shared by Presenter and PDF export. */
export function buildDeckEntries(
  initiatives: Initiative[],
  options: DeckOptions = {},
): DeckEntry[] {
  const includeSummaries = options.includeSummaries ?? true;
  const entries: DeckEntry[] = [];
  let initiativeIndex = 0;

  for (const category of CATEGORIES) {
    const items = orderCategoryInitiatives(category, initiatives);

    // Dividers always appear so the deck shows every pillar, even when empty.
    entries.push({
      kind: "divider",
      id: `divider-${category.id}`,
      sectionName: category.name,
    });
    if (items.length === 0) continue;
    if (includeSummaries) {
      entries.push({
        kind: "summary",
        id: `summary-${category.id}`,
        sectionName: category.name,
        categoryName: category.name,
        initiatives: items,
      });
    }

    for (const initiative of items) {
      entries.push({
        kind: "initiative",
        id: `initiative-${initiative.id}`,
        initiative,
        initiativeIndex,
      });
      initiativeIndex += 1;
    }
  }

  // The cover always leads the deck, even with no initiatives.
  return [{ kind: "cover", id: "cover" }, ...entries];
}
