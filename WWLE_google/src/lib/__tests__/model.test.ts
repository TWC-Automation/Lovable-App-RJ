import { describe, expect, it } from "vitest";
import {
  assignCodes,
  CATEGORIES,
  codeFor,
  joinResultLines,
  orderCategoryInitiatives,
  orderSubgroups,
  parseResultBullets,
  resultLines,
  serializeResultBullets,
  type InitiativeContent,
} from "@/lib/initiatives/model";
import { buildDeckEntries } from "@/lib/slide-deck";
import { isRequestedExportEntry } from "@/lib/exportSlidesPdf";

function content(overrides: Partial<InitiativeContent>): InitiativeContent {
  return {
    id: "id",
    slug: "slug",
    category: "safety",
    subgroup: "Operations",
    title: "Title",
    leader: "Leader",
    overallStatus: "on_track",
    background: "",
    goal: "",
    currentResults: "",
    methods: [],
    nextActions: [],
    kpis: [],
    updatedAt: "2026-06-30",
    updatedBy: "Leader",
    updatedAtRaw: "2026-06-30T00:00:00Z",
    ...overrides,
  };
}

describe("codeFor", () => {
  it("maps category and subgroup to the PPT abbreviations", () => {
    expect(codeFor("safety", "Operations")).toBe("SHW-O");
    expect(codeFor("safety", "Commercial")).toBe("SHW-C");
    expect(codeFor("people", "")).toBe("OP");
    expect(codeFor("customers", "Growth — Branded")).toBe("OC-GB");
    expect(codeFor("customers", "Growth — Non-Branded")).toBe("OC-GNB");
    expect(codeFor("customers", "Operations")).toBe("OC-O");
    expect(codeFor("improvement", "Commercial")).toBe("CI-C");
    expect(codeFor("philanthropy", "")).toBe("P");
  });
});

describe("assignCodes", () => {
  it("numbers initiatives sequentially within each code group", () => {
    const rows = [
      content({ slug: "a" }),
      content({ slug: "b" }),
      content({ slug: "c", subgroup: "Commercial" }),
      content({ slug: "d", category: "people", subgroup: "" }),
    ];
    expect(assignCodes(rows).map((i) => `${i.code} #${i.codeNumber}`)).toEqual([
      "SHW-O #1",
      "SHW-O #2",
      "SHW-C #1",
      "OP #1",
    ]);
  });
});

describe("resultLines", () => {
  it("splits newline-separated results and drops blanks", () => {
    expect(resultLines("one\n\n  two \r\nthree")).toEqual(["one", "two", "three"]);
  });

  it("round-trips through joinResultLines", () => {
    const lines = ["one", "two"];
    expect(resultLines(joinResultLines(lines))).toEqual(lines);
  });
});

describe("subgroup ordering", () => {
  const customers = CATEGORIES.find((c) => c.id === "customers")!;

  it("puts declared subgroups first and unknown ones alphabetically last", () => {
    expect(orderSubgroups(customers, ["Zeta", "Growth — Branded", "Operations", "Alpha"])).toEqual([
      "Operations",
      "Growth — Branded",
      "Alpha",
      "Zeta",
    ]);
  });

  it("orders initiatives of a category by subgroup, preserving order within a subgroup", () => {
    const rows = assignCodes([
      content({ id: "a", category: "customers", subgroup: "Growth — Branded" }),
      content({ id: "b", category: "customers", subgroup: "Operations" }),
      content({ id: "c", category: "customers", subgroup: "Operations" }),
      content({ id: "d", category: "safety", subgroup: "Operations" }),
    ]);
    expect(orderCategoryInitiatives(customers, rows).map((i) => i.id)).toEqual(["b", "c", "a"]);
  });

  it("keeps a flat list for categories without declared subgroups", () => {
    const people = CATEGORIES.find((c) => c.id === "people")!;
    const rows = assignCodes([
      content({ id: "x", category: "people", subgroup: "Zeta" }),
      content({ id: "y", category: "people", subgroup: "Alpha" }),
    ]);
    expect(orderCategoryInitiatives(people, rows).map((i) => i.id)).toEqual(["x", "y"]);
  });
});

describe("slide deck ordering", () => {
  it("builds one canonical cover, section, summary and Home-ordered initiative sequence", () => {
    const rows = assignCodes([
      content({ id: "branded", category: "customers", subgroup: "Growth — Branded" }),
      content({ id: "safety", category: "safety", subgroup: "Operations" }),
      content({ id: "operations", category: "customers", subgroup: "Operations" }),
    ]);

    expect(buildDeckEntries(rows).map((entry) => entry.id)).toEqual([
      "cover",
      "divider-safety",
      "summary-safety",
      "initiative-safety",
      "divider-people",
      "divider-customers",
      "summary-customers",
      "initiative-operations",
      "initiative-branded",
      "divider-improvement",
      "divider-philanthropy",
    ]);
  });


  it("skips Pillar Scorecard slides when the admin setting is off", () => {
    const rows = assignCodes([content({ id: "safety", category: "safety", subgroup: "Operations" })]);
    expect(
      buildDeckEntries(rows, { includeSummaries: false }).map((e) => e.id),
    ).toEqual([
      "cover",
      "divider-safety",
      "initiative-safety",
      "divider-people",
      "divider-customers",
      "divider-improvement",
      "divider-philanthropy",
    ]);
  });
});

describe("export lane synchronization", () => {
  it("rejects a lane's previous slide and accepts only the requested entry", () => {
    const target = {
      getAttribute: (name: string) => (name === "data-export-entry-id" ? "cover" : null),
    };

    expect(isRequestedExportEntry(target, "divider-safety")).toBe(false);
    expect(isRequestedExportEntry(target, "cover")).toBe(true);
  });
});

describe("current results rows", () => {
  it("keeps interior spaces and drops empty rows when normalized on save", () => {
    const editedRows = ["Grew unit volume by 12 % ", "", "  Cut downtime  "];
    const normalized = joinResultLines(resultLines(joinResultLines(editedRows)));

    expect(resultLines(normalized)).toEqual(["Grew unit volume by 12 %", "Cut downtime"]);
  });

  it("preserves a trailing space in the raw editing buffer", () => {
    expect(joinResultLines(["Typing a word "])).toBe("Typing a word ");
  });

  it("round-trips sub-bullets through the stored marker", () => {
    const bullets = [
      { text: "Top level", level: 0 as const },
      { text: "Detail", level: 1 as const },
    ];
    expect(serializeResultBullets(bullets)).toBe("Top level\n- Detail");
    expect(parseResultBullets(serializeResultBullets(bullets))).toEqual(bullets);
  });

  it("treats legacy unmarked content as top-level bullets", () => {
    expect(parseResultBullets("one\ntwo")).toEqual([
      { text: "one", level: 0 },
      { text: "two", level: 0 },
    ]);
  });

  it("never leaves the first bullet as a sub-bullet", () => {
    expect(parseResultBullets("- only")).toEqual([{ text: "only", level: 0 }]);
    expect(serializeResultBullets([{ text: "only", level: 1 }])).toBe("only");
  });

  it("drops empty rows and trims when serializing on save", () => {
    expect(
      serializeResultBullets([
        { text: "Grew unit volume by 12 % ", level: 0 },
        { text: "  ", level: 1 },
        { text: "  Cut downtime  ", level: 1 },
      ]),
    ).toBe("Grew unit volume by 12 %\n- Cut downtime");
  });
});
