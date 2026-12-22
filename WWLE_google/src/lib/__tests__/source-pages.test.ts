import { describe, expect, it } from "vitest";
import { buildSourcePages } from "@/lib/template-sheet/source-pages";
import { CATEGORIES } from "@/lib/initiatives/model";
import type { IntakeDraft } from "@/lib/initiativeIntake";

const item = (category: string, title: string, sourcePaths: string[], subgroup = "") => ({
  draft: { category, subgroup, title: { text: title } } as unknown as IntakeDraft,
  sourcePaths,
});

describe("buildSourcePages", () => {
  it("orders pictures by pillar and lists a shared picture once with all titles", () => {
    const [first, second] = CATEGORIES;
    const pages = buildSourcePages([
      item(second.id, "B1", ["b.png"]),
      item(first.id, "A1", ["a.png"]),
      item(first.id, "A2", ["a.png"]),
    ]);
    expect(pages.map((p) => p.path)).toEqual(["a.png", "b.png"]);
    expect(pages[0].titles).toEqual(["A1", "A2"]);
    expect(pages[0].heading).toBe(first.name);
  });

  it("puts drafts without a pillar last under Unassigned", () => {
    const pages = buildSourcePages([
      item("", "X", ["x.png"]),
      item(CATEGORIES[0].id, "A", ["a.png"]),
    ]);
    expect(pages.map((p) => p.heading)).toEqual([CATEGORIES[0].name, "Unassigned"]);
  });
});

it("uses neutral captions for legacy batches and conflicting pillars", () => {
  const pages = buildSourcePages([item("safety", "A", ["a.png", "b.png"])]);
  expect(pages.every((p) => p.heading === "Source planning sheet" && p.titles.length === 0)).toBe(
    true,
  );
  const shared = buildSourcePages([item("safety", "A", ["a.png"]), item("people", "B", ["a.png"])]);
  expect(shared[0].heading).toBe("Source planning sheet");
});
it("keeps captions when a multiple-photo attribution is explicit", () => {
  const entry = item("safety", "A", ["a.png", "b.png"]);
  entry.draft.sourceAttribution = "exact";
  expect(buildSourcePages([entry]).every((p) => p.titles[0] === "A")).toBe(true);
});
