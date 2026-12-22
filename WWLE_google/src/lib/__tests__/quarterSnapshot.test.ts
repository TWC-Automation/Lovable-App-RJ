import { describe, it, expect } from "vitest";
import {
  parseQuarterSnapshot,
  quarterLabel,
  slugsToRemove,
  SNAPSHOT_UNREADABLE,
} from "@/lib/quarterSnapshot";

const initiative = {
  slug: "shw-o-1",
  category: "Safety, Health & Wellness",
  title: "Reduce recordable injuries",
  overallStatus: "on_track",
};

describe("quarterSnapshot", () => {
  it("parses a minimal snapshot and fills defaults", () => {
    const snap = parseQuarterSnapshot({
      quarter: 2,
      year: 2026,
      initiatives: [initiative],
    });
    expect(snap.initiatives[0].subgroup).toBe("");
    expect(snap.initiatives[0].methods).toEqual([]);
    expect(snap.kpiImages).toBeUndefined();
  });

  it("keeps KPI image rows when present", () => {
    const snap = parseQuarterSnapshot({
      quarter: 2,
      year: 2026,
      initiatives: [initiative],
      kpiImages: [{ initiativeSlug: "shw-o-1", kpiId: "k1", originalUrl: "shw-o-1/k1/a.png" }],
    });
    expect(snap.kpiImages?.[0].selected).toBe("original");
    expect(snap.kpiImages?.[0].stylizedUrl).toBeNull();
  });

  it("rejects an unreadable snapshot", () => {
    expect(() => parseQuarterSnapshot({ quarter: 9, year: 2026, initiatives: [] })).toThrow(
      SNAPSHOT_UNREADABLE,
    );
    expect(() => parseQuarterSnapshot(null)).toThrow(SNAPSHOT_UNREADABLE);
  });

  it("flags only live slugs missing from the snapshot", () => {
    expect(slugsToRemove(["a", "b", "c"], ["a", "c"])).toEqual(["b"]);
    expect(slugsToRemove(["a"], ["a", "z"])).toEqual([]);
  });

  it("formats the quarter label used for typed confirmation", () => {
    expect(quarterLabel(3, 2026)).toBe("Q3 2026");
  });
});
