import { describe, expect, it } from "vitest";
import { buildDeckEntries } from "./slide-deck";
import { CATEGORIES } from "@/lib/initiatives/model";

describe("buildDeckEntries with no initiatives", () => {
  it("returns the cover followed by one divider per pillar", () => {
    const entries = buildDeckEntries([]);
    expect(entries.map((e) => e.kind)).toEqual(["cover", "divider", "divider", "divider", "divider", "divider"]);
    expect(entries.slice(1).map((e) => e.id)).toEqual(CATEGORIES.map((c) => `divider-${c.id}`));
  });
});
