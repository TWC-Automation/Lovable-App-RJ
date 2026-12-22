import { afterEach, describe, expect, it } from "vitest";
import {
  clearKpiImageOverride,
  findOverrideRow,
  hasKpiImageOverride,
  referencedPaths,
  setKpiImageOverride,
  snapshotEntriesToRows,
} from "@/lib/kpi-image-override";

const entry = {
  initiativeSlug: "a",
  kpiId: "k1",
  originalUrl: "a/k1/original-1.png",
  stylizedUrl: "a/k1/stylized-1.png",
  selected: "stylized",
};

afterEach(() => clearKpiImageOverride());

describe("archived quarter charts", () => {
  it("uses the saved chart, not the live one", () => {
    setKpiImageOverride(snapshotEntriesToRows([entry]));
    expect(findOverrideRow("a", "k1")?.original_url).toBe("a/k1/original-1.png");
    expect(findOverrideRow("a", "k1")?.selected).toBe("stylized");
  });

  it("shows no chart when the quarter saved no chart list", () => {
    setKpiImageOverride(snapshotEntriesToRows(undefined));
    expect(hasKpiImageOverride()).toBe(true);
    expect(findOverrideRow("a", "k1")).toBeNull();
  });

  it("protects files a locked quarter still uses", () => {
    const paths = referencedPaths([[entry], undefined]);
    expect(paths.has("a/k1/original-1.png")).toBe(true);
    expect(paths.has("a/k1/stylized-1.png")).toBe(true);
    expect(paths.has("a/k1/original-2.png")).toBe(false);
  });
});
