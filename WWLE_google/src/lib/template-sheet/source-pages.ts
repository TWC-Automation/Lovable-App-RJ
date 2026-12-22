import { CATEGORIES } from "@/lib/initiatives/model";
import type { IntakeDraft } from "@/lib/initiativeIntake";

export interface SourcePage {
  path: string;
  /** e.g. "Our Customers · Commercial" */
  heading: string;
  /** Titles of the published initiatives read from this picture. */
  titles: string[];
}

interface SnapshotItem {
  draft: IntakeDraft;
  sourcePaths: string[];
}

/**
 * One page per distinct source picture, ordered by pillar (site order), then
 * sub-category, then first appearance. A picture shared by several
 * initiatives appears once and lists all their titles.
 */
export function buildSourcePages(items: SnapshotItem[]): SourcePage[] {
  const pillarIndex = (id: string) => {
    const i = CATEGORIES.findIndex((c) => c.id === id);
    return i === -1 ? CATEGORIES.length : i;
  };
  const ordered = items
    .map((item, index) => ({ item, index }))
    .sort(
      (a, b) =>
        pillarIndex(a.item.draft.category) - pillarIndex(b.item.draft.category) ||
        a.item.draft.subgroup.localeCompare(b.item.draft.subgroup) ||
        a.index - b.index,
    );

  const pages = new Map<string, SourcePage>();
  const ambiguous = new Set<string>();
  for (const { item } of ordered) {
    const pillar = CATEGORIES.find((c) => c.id === item.draft.category)?.name ?? "Unassigned";
    const heading = item.draft.subgroup ? `${pillar} · ${item.draft.subgroup}` : pillar;
    const title = item.draft.title.text.trim();
    for (const path of item.sourcePaths) {
      if (item.sourcePaths.length > 1 && item.draft.sourceAttribution !== "exact")
        ambiguous.add(path);
      const page = pages.get(path);
      if (page) {
        if (page.heading !== heading) ambiguous.add(path);
        if (title && !page.titles.includes(title)) page.titles.push(title);
      } else {
        pages.set(path, { path, heading, titles: title ? [title] : [] });
      }
    }
  }
  return [...pages.values()].map((page) =>
    ambiguous.has(page.path) ? { ...page, heading: "Source planning sheet", titles: [] } : page,
  );
}
