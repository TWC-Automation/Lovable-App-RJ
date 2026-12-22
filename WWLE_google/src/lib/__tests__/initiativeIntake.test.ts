import { describe, expect, it } from "vitest";
import { parseIntakeResponse, ILLEGIBLE_MARKER } from "@/lib/initiative-intake-prompt";
import {
  draftFromPayload,
  readyToPublish,
  slugifyTitle,
  uniqueSlug,
  unresolvedCount,
  unresolvedFlags,
} from "@/lib/initiativeIntake";

const wellFormed = JSON.stringify({
  initiatives: [
    {
      title: { text: "Rolling Stock Safety", uncertain: [] },
      category: "safety",
      subgroup: "Operations",
      leader: { text: "J. Smith", uncertain: ["J. Smith"] },
      background: { text: "Aging fleet", uncertain: [] },
      goal: { text: "Zero incidents", uncertain: [] },
      methods: [
        {
          description: { text: `Replace ${ILLEGIBLE_MARKER} units`, uncertain: [ILLEGIBLE_MARKER] },
          owner: { text: "Ops", uncertain: [] },
          timing: { text: "Q3", uncertain: [] },
          status: "at_risk",
        },
      ],
      nextActions: [],
    },
  ],
});

describe("parseIntakeResponse", () => {
  it("parses well-formed JSON", () => {
    const result = parseIntakeResponse(wellFormed);
    expect(result?.initiatives).toHaveLength(1);
    expect(result?.initiatives[0].methods[0].status).toBe("at_risk");
  });

  it("parses fenced JSON", () => {
    const result = parseIntakeResponse("```json\n" + wellFormed + "\n```");
    expect(result?.initiatives[0].title.text).toBe("Rolling Stock Safety");
  });

  it("drops an unknown category", () => {
    const result = parseIntakeResponse(
      JSON.stringify({
        initiatives: [{ title: { text: "X", uncertain: [] }, category: "sales" }],
      }),
    );
    expect(result?.initiatives[0].category).toBe("");
  });

  it("returns null for unusable output", () => {
    expect(parseIntakeResponse("I could not read the image.")).toBeNull();
  });

  it("accepts an empty result", () => {
    expect(parseIntakeResponse('{"initiatives":[]}')?.initiatives).toEqual([]);
  });
});

describe("draft flags", () => {
  const draft = () => {
    const parsed = parseIntakeResponse(wellFormed);
    if (!parsed) throw new Error("fixture failed to parse");
    return draftFromPayload(parsed.initiatives[0], ["intake/u/1.png"]);
  };

  it("counts unresolved flags", () => {
    expect(unresolvedCount(draft())).toBe(2);
    expect(readyToPublish(draft())).toBe(false);
  });

  it("clears a flag when the wording is edited", () => {
    const d = draft();
    d.leader.text = "John Smith";
    expect(unresolvedFlags(d.leader)).toEqual([]);
  });

  it("clears a flag when confirmed as-is", () => {
    const d = draft();
    d.leader.confirmed = ["J. Smith"];
    expect(unresolvedFlags(d.leader)).toEqual([]);
  });

  it("is publishable once every flag is resolved", () => {
    const d = draft();
    d.leader.confirmed = ["J. Smith"];
    d.methods[0].description.text = "Replace 12 units";
    expect(unresolvedCount(d)).toBe(0);
    expect(readyToPublish(d)).toBe(true);
  });

  it("blocks publishing without a title or pillar", () => {
    const d = draft();
    d.leader.confirmed = ["J. Smith"];
    d.methods[0].description.confirmed = [ILLEGIBLE_MARKER];
    d.category = "";
    expect(readyToPublish(d)).toBe(false);
  });
});

describe("slugs", () => {
  it("slugifies titles", () => {
    expect(slugifyTitle("Safety — Rolling Stock & PSIF")).toBe("safety-rolling-stock-psif");
    expect(slugifyTitle("!!!")).toBe("initiative");
  });

  it("uniquifies against taken slugs", () => {
    expect(uniqueSlug("safety", [])).toBe("safety");
    expect(uniqueSlug("safety", ["safety"])).toBe("safety-2");
    expect(uniqueSlug("safety", ["safety", "safety-2"])).toBe("safety-3");
  });
});

describe("goal is never read from pictures", () => {
  it("leaves goal empty and keeps the title verbatim", () => {
    const parsed = parseIntakeResponse(wellFormed);
    const draft = draftFromPayload(parsed!.initiatives[0], ["a.jpg"]);
    expect(draft.goal.text).toBe("");
    expect(draft.title.text).toBe("Rolling Stock Safety");
  });
});

it("attaches only the photos attributed to each extracted initiative", () => {
  const payload = parseIntakeResponse(wellFormed)!.initiatives[0];
  const draft = draftFromPayload({ ...payload, sourceImages: [1, 1] }, ["a.png", "b.png"]);
  expect(draft.sourcePaths).toEqual(["b.png"]);
  expect(draft.sourceAttribution).toBe("exact");
  const fallback = draftFromPayload({ ...payload, sourceImages: [9] }, ["a.png", "b.png"]);
  expect(fallback.sourcePaths).toEqual(["a.png", "b.png"]);
  expect(fallback.sourceAttribution).toBe("batch");
});
