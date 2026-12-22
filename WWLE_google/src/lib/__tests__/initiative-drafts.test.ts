import { describe, expect, it } from "vitest";
import { draftFromPayload, type IntakeDraft } from "@/lib/initiativeIntake";
import {
  draftsToInitiatives,
  draftsWithMissingSource,
  groupDraftsBySource,
  publishCounts,
  publishState,
  splitForPublish,
  type DraftRecord,
} from "@/lib/initiative-drafts";

const field = (text: string) => ({ text, uncertain: [], confirmed: [] });

const payloadField = (text: string) => ({ text, uncertain: [] });

function draft(overrides: Partial<IntakeDraft> = {}): IntakeDraft {
  const base = draftFromPayload(
    {
      title: payloadField("Reduce recordable injuries"),
      category: "safety",
      subgroup: "Operations",
      leader: payloadField("A. Owner"),
      background: payloadField("Injury rate plateaued."),
      goal: payloadField("Cut recordables by 20%."),
      pillarGoal: payloadField("Everyone home safe."),
      pillarKpis: payloadField("TRIR"),
      methods: [],
      nextActions: [],
    } as never,
    ["intake/a.jpg"],
  );
  return { ...base, ...overrides };
}

function record(overrides: Partial<DraftRecord> = {}): DraftRecord {
  return {
    id: "row-1",
    targetYear: 2027,
    draft: draft(),
    sourcePaths: ["intake/a.jpg"],
    publishedSlug: null,
    publishedAt: null,
    updatedAt: "2026-09-10T10:00:00.000Z",
    ...overrides,
  };
}

describe("publishState", () => {
  it("reports a draft that has never been published", () => {
    expect(publishState(record())).toBe("unpublished");
  });

  it("reports a published draft that has not changed since", () => {
    expect(
      publishState(
        record({
          publishedSlug: "reduce-recordable-injuries",
          publishedAt: "2026-09-10T11:00:00.000Z",
          updatedAt: "2026-09-10T10:00:00.000Z",
        }),
      ),
    ).toBe("published");
  });

  it("reports a published draft edited after publishing", () => {
    expect(
      publishState(
        record({
          publishedSlug: "reduce-recordable-injuries",
          publishedAt: "2026-09-10T10:00:00.000Z",
          updatedAt: "2026-09-10T12:00:00.000Z",
        }),
      ),
    ).toBe("edited");
  });
});

describe("splitForPublish", () => {
  it("skips drafts without a title or pillar", () => {
    const incomplete = record({
      id: "row-2",
      draft: draft({ title: field(""), category: "" }),
    });
    const { ready, skipped } = splitForPublish([record(), incomplete]);
    expect(ready.map((r) => r.id)).toEqual(["row-1"]);
    expect(skipped).toEqual(["Untitled initiative"]);
  });

  it("counts new versus in-place updates", () => {
    const counts = publishCounts([
      record(),
      record({
        id: "row-2",
        publishedSlug: "reduce-recordable-injuries",
        publishedAt: "2026-09-10T11:00:00.000Z",
      }),
    ]);
    expect(counts).toEqual({ added: 1, updated: 1, skipped: 0 });
  });
});

describe("draftsToInitiatives", () => {
  it("maps a draft onto the live initiative shape for previewing", () => {
    const [initiative] = draftsToInitiatives([draft()]);
    expect(initiative.title).toBe("Reduce recordable injuries");
    expect(initiative.category).toBe("safety");
    expect(initiative.overallStatus).toBe("on_track");
    expect(initiative.slug).toBe("reduce-recordable-injuries");
    expect(initiative.code).toBeTruthy();
  });

  it("keeps pillars in site order", () => {
    const philanthropy = draft({
      title: field("Give back"),
      category: "philanthropy",
      subgroup: "",
    });
    const result = draftsToInitiatives([philanthropy, draft()]);
    expect(result.map((i) => i.category)).toEqual(["safety", "philanthropy"]);
  });
});

describe("groupDraftsBySource", () => {
  it("makes one group per set of source images, in the order they were read", () => {
    const groups = groupDraftsBySource([
      record({ id: "b", sourcePaths: ["intake/b.jpg"], updatedAt: "2026-09-10T12:00:00.000Z" }),
      record({ id: "a", sourcePaths: ["intake/a.jpg"], updatedAt: "2026-09-10T10:00:00.000Z" }),
    ]);
    expect(groups.map((g) => g.key)).toEqual(["intake/a.jpg", "intake/b.jpg"]);
    expect(groups[0].records).toHaveLength(1);
  });

  it("labels groups by pillar and numbers repeats of the same pillar", () => {
    const groups = groupDraftsBySource([
      record({ id: "a", sourcePaths: ["intake/a.jpg"], updatedAt: "2026-09-10T10:00:00.000Z" }),
      record({ id: "b", sourcePaths: ["intake/b.jpg"], updatedAt: "2026-09-10T11:00:00.000Z" }),
    ]);
    expect(groups.map((g) => g.label)).toEqual([
      "Safety, Health & Wellness",
      "Safety, Health & Wellness 2",
    ]);
  });

  it("labels a group with no pillar chosen as Unassigned", () => {
    const groups = groupDraftsBySource([record({ draft: draft({ category: "" }) })]);
    expect(groups[0].label).toBe("Unassigned");
  });

  it("keeps drafts without source images in a Manual group", () => {
    const groups = groupDraftsBySource([record({ sourcePaths: [] })]);
    expect(groups[0].key).toBe("manual");
    expect(groups[0].label).toBe("Manual");
  });

  it("counts items still needing review per group", () => {
    const flagged = draft({
      title: { text: "Reduce injuries", uncertain: ["Reduce"], confirmed: [] },
    });
    const groups = groupDraftsBySource([record({ draft: flagged })]);
    expect(groups[0].pendingCount).toBe(1);
  });
});

describe("applySnipToGroup", () => {
  it("sets the same Pillar KPI picture on every draft in the group only", async () => {
    const { applySnipToGroup } = await import("@/lib/initiative-drafts");
    const records = [
      { draft: { id: "a", pillarKpiSnip: null } },
      { draft: { id: "b", pillarKpiSnip: null } },
      { draft: { id: "c", pillarKpiSnip: null } },
    ];
    const snip = { sourcePath: "p.png", x: 0, y: 0, width: 1, height: 1 };
    const out = applySnipToGroup(records, ["a", "b"], snip as never);
    expect(out.map((r) => r.draft.pillarKpiSnip)).toEqual([snip, snip, null]);
  });
});

describe("source picture helpers", () => {
  const recs = [
    { draft: { id: "a", sourcePaths: ["old.jpg"], pillarKpiSnip: { sourcePath: "old.jpg", box: { x: 0, y: 0, width: 1, height: 1 }, auto: true } } },
    { draft: { id: "b", sourcePaths: ["other.jpg"], pillarKpiSnip: null } },
  ];
  it("keeps a picture a draft still uses", async () => {
    const { isPathInUse } = await import("@/lib/initiative-drafts");
    expect(isPathInUse(recs as never, "old.jpg")).toBe(true);
    expect(isPathInUse(recs as never, "gone.jpg")).toBe(false);
  });
  it("re-links only drafts that used the replaced picture", async () => {
    const { replaceSourcePath } = await import("@/lib/initiative-drafts");
    const out = replaceSourcePath(recs as never[], "old.jpg", "new.jpg") as typeof recs;
    expect(out[0].draft.sourcePaths).toEqual(["new.jpg"]);
    expect(out[0].draft.pillarKpiSnip?.sourcePath).toBe("new.jpg");
    expect(out[1].draft.sourcePaths).toEqual(["other.jpg"]);
  });
});

describe("replaceSourcePath keeps both link copies in sync", () => {
  it("re-links a draft when only the saved copy still has the old picture", async () => {
    const { replaceSourcePath } = await import("@/lib/initiative-drafts");
    const r = record({ sourcePaths: ["old.jpg"], draft: { ...draft(), sourcePaths: ["other.jpg"] } });
    const [out] = replaceSourcePath([r], "old.jpg", "new.jpg");
    expect(out.sourcePaths).toEqual(["new.jpg"]);
  });
  it("updates both copies when both have the old picture", async () => {
    const { replaceSourcePath } = await import("@/lib/initiative-drafts");
    const r = record({ sourcePaths: ["old.jpg"], draft: { ...draft(), sourcePaths: ["old.jpg"] } });
    const [out] = replaceSourcePath([r], "old.jpg", "new.jpg");
    expect(out.sourcePaths).toEqual(["new.jpg"]);
    expect(out.draft.sourcePaths).toEqual(["new.jpg"]);
  });
});

describe("draftsWithMissingSource", () => {
  it("lists only drafts that point at a deleted picture", () => {
    const a = record({ id: "a", sourcePaths: ["gone.jpg"] });
    const b = record({ id: "b", sourcePaths: ["ok.jpg"] });
    const titles = draftsWithMissingSource([a, b], new Set(["gone.jpg"]));
    expect(titles).toHaveLength(1);
  });
  it("returns nothing when every picture exists", () => {
    expect(draftsWithMissingSource([record({ sourcePaths: ["ok.jpg"] })], new Set())).toEqual([]);
  });
});

describe("groupMissingSources", () => {
  it("lists each missing picture once with every draft that uses it", async () => {
    const { groupMissingSources } = await import("@/lib/initiative-drafts");
    const a = record({ id: "a", sourcePaths: ["gone.jpg"] });
    const b = record({ id: "b", sourcePaths: ["gone.jpg"] });
    const c = record({ id: "c", sourcePaths: ["ok.jpg"] });
    const groups = groupMissingSources([a, b, c], new Set(["gone.jpg"]));
    expect(groups).toHaveLength(1);
    expect(groups[0].path).toBe("gone.jpg");
    expect(groups[0].titles).toHaveLength(2);
  });
  it("returns nothing when no picture is missing", async () => {
    const { groupMissingSources } = await import("@/lib/initiative-drafts");
    expect(groupMissingSources([record()], new Set())).toEqual([]);
  });
});

describe("applyPillarDetailsToGroup", () => {
  it("updates every draft in the tab and no others", async () => {
    const { applyPillarDetailsToGroup } = await import("@/lib/initiative-drafts");
    const mk = (id: string) => ({ draft: { id, category: "", subgroup: "", pillarGoal: { text: "", uncertain: [], confirmed: [] } } });
    const out = applyPillarDetailsToGroup([mk("a"), mk("b"), mk("c")], ["a", "b"], { category: "people", subgroup: "Ops" });
    expect(out.map((r) => r.draft.category)).toEqual(["people", "people", ""]);
    expect(out[1].draft.subgroup).toBe("Ops");
  });
});
