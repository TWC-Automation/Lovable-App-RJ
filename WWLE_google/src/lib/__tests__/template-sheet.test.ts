import { describe, expect, it } from "vitest";
import { buildPillarSheets, plainText, sheetFileName } from "@/lib/template-sheet/build";
import { safeSheetName } from "@/lib/template-sheet/export-xlsx";
import type { Initiative } from "@/lib/initiatives/model";
import type { PillarInfo } from "@/lib/pillar-info/service";

const initiative = (over: Partial<Initiative> = {}): Initiative =>
  ({
    id: "1",
    slug: "a",
    category: "safety",
    subgroup: "Safety",
    title: "Reduce injuries",
    leader: "A. Leader",
    overallStatus: "on_track",
    background: "",
    goal: "",
    currentResults: "",
    methods: [
      {
        id: "m1",
        description: "Do <b>the</b> thing",
        owner: "M. Owner",
        timing: "Q1",
        status: "on_track",
        controlItem: "Injury rate",
        supportingMembers: "Team A",
        signOffs: "VP",
      },
    ],
    nextActions: [],
    kpis: [],
    sortOrder: 0,
    updatedAt: "",
    updatedBy: "",
    ...over,
  }) as Initiative;

const info = new Map<string, PillarInfo>([
  ["safety", { category: "safety", goalStatement: "Zero harm", kpis: "TRIR" }],
]);

describe("template sheet builder", () => {
  it("strips markup from field text", () => {
    expect(plainText("Do <b>the</b>&nbsp;thing **now**")).toBe("Do the thing now");
  });

  it("builds a sheet with pillar metadata", () => {
    const sheets = buildPillarSheets([initiative()], info);
    expect(sheets).toHaveLength(1);
    expect(sheets[0].goalStatement).toBe("Zero harm");
    expect(sheets[0].kpis).toBe("");
  });

  it("numbers initiatives without adding an extra method row", () => {
    const [sheet] = buildPillarSheets([initiative()], info);
    const first = sheet.initiatives[0];
    expect(first.number).toBe(1);
    expect(first.rows).toHaveLength(1);
    expect(first.rows[0].method).toBe("Do the thing");
    expect(first.rows[0].controlItem).toBe("Injury rate");
  });

  it("splits a pillar into one sheet per sub-category, renumbering each page", () => {
    const sheets = buildPillarSheets(
      [
        initiative({ id: "1", category: "improvement", subgroup: "Commercial", title: "C1" }),
        initiative({ id: "2", category: "improvement", subgroup: "Operations", title: "O1" }),
        initiative({ id: "3", category: "improvement", subgroup: "Operations", title: "O2" }),
      ],
      info,
    );
    expect(sheets.map((s) => s.subgroup)).toEqual(["Operations", "Commercial"]);
    expect(sheets[0].sheetTitle).toBe("Continuous Improvement — Operations");
    expect(sheets[0].functionLabel).toBe("Operations");
    expect(sheets[0].initiatives.map((i) => i.number)).toEqual([1, 2]);
    expect(sheets[1].initiatives[0].number).toBe(1);
    expect(sheets[1].initiatives[0].title).toBe("C1");
  });

  it("keeps pillars without sub-categories on a single sheet", () => {
    const sheets = buildPillarSheets(
      [
        initiative({ id: "1", category: "people", subgroup: "", title: "P1" }),
        initiative({ id: "2", category: "people", subgroup: "", title: "P2" }),
      ],
      info,
    );
    expect(sheets).toHaveLength(1);
    expect(sheets[0].subgroup).toBe("");
    expect(sheets[0].sheetTitle).toBe("Our People");
  });

  it("truncates worksheet names to Excel's limit", () => {
    expect(safeSheetName("Continuous Improvement — Operations")).toHaveLength(31);
    expect(safeSheetName("Our People")).toBe("Our People");
  });

  it("names files with the current date and extension", () => {
    expect(sheetFileName("Base", "xlsx")).toMatch(/^Base-\d{4}-\d{2}-\d{2}\.xlsx$/);
  });
});

describe("kpiBoxHeight", () => {
  it("sizes the Pillar KPIs box to a 2:1 picture with no extra space", async () => {
    const { kpiBoxHeight } = await import("@/lib/template-sheet/export-pdf");
    expect(kpiBoxHeight({ width: 788, height: 394 })).toBeCloseTo(205, 0);
    expect(kpiBoxHeight(undefined)).toBe(65);
  });
});
