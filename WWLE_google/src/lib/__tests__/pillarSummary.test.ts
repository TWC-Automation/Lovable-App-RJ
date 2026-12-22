import { describe, expect, it } from "vitest";
import type { Initiative } from "@/lib/initiatives/model";
import {
  collectFlaggedMethods,
  flaggedMarkerIndex,
  pairColorForStatus,
  AT_RISK_COLORS,
  STOPPED_COLORS,
  countByStatus,
  isException,
  limitWords,
  sortExceptionFirst,
  groupPillarInitiatives,
  findCategoryByName,
} from "@/lib/pillarSummary";

import { parsePillarSummary, WORD_LIMITS } from "@/lib/pillar-summary-prompt";
import type { Status } from "@/components/status/StatusIcon";

function make(id: string, status: Status, subgroup = "Operations"): Initiative {
  return {
    id,
    slug: id,
    category: "Our Customers",
    subgroup,
    title: `Initiative ${id}`,
    leader: "Leader",
    overallStatus: status,
    background: "",
    goal: "",
    currentResults: "",
    methods: [],
    nextActions: [],
    kpis: [],
    updatedAt: "2026-01-01",
    updatedBy: "someone",
    updatedAtRaw: "2026-01-01T00:00:00Z",
    code: "OC-O",
    codeNumber: 1,
  };
}

describe("pillar summary aggregation", () => {
  it("counts each status and the total", () => {
    const counts = countByStatus([
      make("a", "on_track"),
      make("b", "at_risk"),
      make("c", "stopped"),
      make("d", "complete"),
      make("e", "on_track"),
    ]);
    expect(counts).toEqual({ total: 5, on_track: 2, complete: 1, at_risk: 1, stopped: 1 });
  });

  it("handles an empty pillar", () => {
    expect(countByStatus([])).toEqual({
      total: 0,
      on_track: 0,
      complete: 0,
      at_risk: 0,
      stopped: 0,
    });
    expect(sortExceptionFirst([])).toEqual([]);
  });

  it("sorts exceptions first and keeps input order within a status", () => {
    const sorted = sortExceptionFirst([
      make("complete", "complete"),
      make("track1", "on_track"),
      make("risk", "at_risk"),
      make("track2", "on_track"),
      make("stopped", "stopped"),
    ]);
    expect(sorted.map((i) => i.id)).toEqual(["stopped", "risk", "track1", "track2", "complete"]);
  });

  it("flags only stopped and at risk as exceptions", () => {
    expect(isException("stopped")).toBe(true);
    expect(isException("at_risk")).toBe(true);
    expect(isException("on_track")).toBe(false);
    expect(isException("complete")).toBe(false);
  });

  it("groups by subgroup when the pillar declares them, keeping stored order inside", () => {
    const groups = groupPillarInitiatives(findCategoryByName("Our Customers"), [
      make("a", "on_track", "Operations"),
      make("b", "stopped", "Operations"),
      make("c", "on_track", "Growth — Branded"),
    ]);
    expect(groups.map((g) => g.subgroup)).toEqual(["Operations", "Growth — Branded"]);
    expect(groups[0].initiatives.map((i) => i.id)).toEqual(["a", "b"]);
  });

  it("returns one flat list in stored order when the pillar has no subgroups", () => {
    const groups = groupPillarInitiatives(findCategoryByName("Our People"), [
      make("a", "on_track", ""),
      make("b", "at_risk", ""),
    ]);
    expect(groups).toHaveLength(1);
    expect(groups[0].subgroup).toBeNull();
    expect(groups[0].initiatives.map((i) => i.id)).toEqual(["a", "b"]);
  });


  it("truncates to a word budget", () => {
    expect(limitWords("one two three four", 2)).toBe("one two…");
    expect(limitWords("one two", 5)).toBe("one two");
    expect(limitWords("   ", 5)).toBe("");
  });
});

describe("parsePillarSummary", () => {
  it("keeps only known initiative ids and enforces word limits", () => {
    const words = Array.from({ length: 60 }, (_, i) => `w${i}`).join(" ");
    const result = parsePillarSummary(
      JSON.stringify({
        pillarHeadline: words,
        initiatives: [
          { id: "a", progressSummary: words, attentionSummary: "", supportNeeded: "" },
          { id: "ghost", progressSummary: "invented", attentionSummary: "", supportNeeded: "" },
          { id: "a", progressSummary: "duplicate", attentionSummary: "", supportNeeded: "" },
        ],
        dataQualityNote: "",
      }),
      ["a"],
    );
    expect(result.initiatives.map((i) => i.id)).toEqual(["a"]);
    expect(result.pillarHeadline.split(" ")).toHaveLength(18);
    expect(result.initiatives[0].progressSummary.split(" ")).toHaveLength(WORD_LIMITS.progress);
  });

  it("ignores any status-like fields the model returns", () => {
    const result = parsePillarSummary(
      '```json\n{"pillarHeadline":"h","initiatives":[{"id":"a","progressSummary":"p","status":"complete"}],"dataQualityNote":""}\n```',
      ["a"],
    );
    expect(result.initiatives[0]).toEqual({
      id: "a",
      progressSummary: "p",
      attentionSummary: "",
      supportNeeded: "",
    });
  });

  it("throws when the response contains no JSON object", () => {
    expect(() => parsePillarSummary("sorry, I cannot help", ["a"])).toThrow();
  });
});

describe("collectFlaggedMethods", () => {
  function withMethods(
    id: string,
    status: Status,
    methods: { status: Status; description: string; timing?: string; timingAlert?: boolean }[],
  ): Initiative {
    return {
      ...make(id, status),
      methods: methods.map((method, index) => ({
        id: `${id}-m${index}`,
        status: method.status,
        description: method.description,
        owner: "Owner",
        timing: method.timing ?? "",
        timingAlert: method.timingAlert,
      })),
    };
  }

  it("keeps only at risk and stopped methods, grouped in stored order", () => {
    const groups = collectFlaggedMethods([
      withMethods("a", "on_track", [
        { status: "on_track", description: "fine" },
        { status: "at_risk", description: "slipping", timing: "Q3", timingAlert: true },
      ]),
      withMethods("b", "stopped", [{ status: "stopped", description: "halted" }]),
      withMethods("c", "complete", [{ status: "complete", description: "done" }]),
    ]);

    expect(groups.map((g) => g.initiativeId)).toEqual(["a", "b"]);
    expect(groups[0].methods).toHaveLength(1);
    expect(groups[0].methods[0].description).toBe("slipping");
    expect(groups[0].methods[0].timingAlert).toBe(true);
  });

  it("returns an empty list when nothing is flagged", () => {
    expect(collectFlaggedMethods([make("a", "on_track"), make("b", "complete")])).toEqual([]);
  });

  it("assigns status shades in stored order and only to flagged initiatives", () => {
    const groups = collectFlaggedMethods([
      withMethods("a", "at_risk", [{ status: "at_risk", description: "slipping" }]),
      withMethods("clean", "on_track", [{ status: "on_track", description: "fine" }]),
      withMethods("b", "stopped", [{ status: "stopped", description: "halted" }]),
    ]);

    expect(groups.map((g) => g.initiativeId)).toEqual(["a", "b"]);
    expect(groups[0].color).toEqual(AT_RISK_COLORS[0]);
    expect(groups[1].color).toEqual(STOPPED_COLORS[0]);

    const index = flaggedMarkerIndex(groups);
    expect(index.get("a")).toEqual({
      count: 1,
      atRisk: 1,
      stopped: 0,
      color: AT_RISK_COLORS[0],
    });
    expect(index.has("clean")).toBe(false);
  });

  it("tallies at risk and stopped methods separately", () => {
    const groups = collectFlaggedMethods([
      withMethods("a", "at_risk", [
        { status: "at_risk", description: "one" },
        { status: "stopped", description: "two" },
        { status: "on_track", description: "three" },
      ]),
    ]);
    const marker = flaggedMarkerIndex(groups).get("a");
    expect(marker?.atRisk).toBe(1);
    expect(marker?.stopped).toBe(1);
    expect(marker?.count).toBe(2);
  });

  it("gives same-status initiatives different shades of the same hue", () => {
    const groups = collectFlaggedMethods([
      withMethods("a", "at_risk", [{ status: "at_risk", description: "one" }]),
      withMethods("b", "at_risk", [{ status: "at_risk", description: "two" }]),
    ]);
    expect(groups[0].color).toEqual(AT_RISK_COLORS[0]);
    expect(groups[1].color).toEqual(AT_RISK_COLORS[1]);
  });


  it("wraps shades within a status ramp", () => {
    expect(pairColorForStatus("at_risk", AT_RISK_COLORS.length)).toEqual(AT_RISK_COLORS[0]);
    expect(pairColorForStatus("stopped", STOPPED_COLORS.length + 1)).toEqual(STOPPED_COLORS[1]);
  });

  it("keeps full method descriptions so the slide can clamp by line", () => {
    const long = Array.from({ length: 40 }, (_, i) => `w${i}`).join(" ");
    const groups = collectFlaggedMethods([
      withMethods("a", "at_risk", [{ status: "at_risk", description: long }]),
    ]);
    expect(groups[0].methods[0].description).toBe(long);
  });
});
