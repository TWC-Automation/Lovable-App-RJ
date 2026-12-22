import { describe, expect, it } from "vitest";
import { initiativeUpdateSchema } from "@/lib/initiatives/schema";

const valid = {
  slug: "safety-ops-example",
  expectedUpdatedAt: "2026-06-30T00:00:00Z",
  subgroup: "Operations",
  title: "Reduce PSIFs",
  leader: "Jack M",
  overallStatus: "at_risk",
  background: "background",
  goal: "goal",
  currentResults: "line one\nline two",
  methods: [{ id: "m1", status: "complete", description: "d", owner: "JM", timing: "2/1" }],
  nextActions: [{ id: "n1", description: "d", owner: "JM", due: "9/1", status: "on_track" }],
  kpis: [{ id: "k1", name: "PSIFs", unit: "", mode: "image", series: [] }],
  updatedBy: "Jack M",
};

describe("initiativeUpdateSchema", () => {
  it("accepts a well-formed update", () => {
    expect(initiativeUpdateSchema.parse(valid).slug).toBe(valid.slug);
  });

  it("rejects an unknown status", () => {
    expect(() => initiativeUpdateSchema.parse({ ...valid, overallStatus: "unknown" })).toThrow();
  });

  it("rejects an empty title", () => {
    expect(() => initiativeUpdateSchema.parse({ ...valid, title: "   " })).toThrow();
  });

  it("requires a concurrency token", () => {
    const { expectedUpdatedAt: _omitted, ...withoutToken } = valid;
    expect(() => initiativeUpdateSchema.parse(withoutToken)).toThrow();
  });

  it("accepts a custom subgroup and rejects an over-long one", () => {
    expect(initiativeUpdateSchema.parse({ ...valid, subgroup: "New Group" }).subgroup).toBe(
      "New Group",
    );
    expect(() =>
      initiativeUpdateSchema.parse({ ...valid, subgroup: "x".repeat(121) }),
    ).toThrow();
  });

  it("defaults a next action status to on_track when missing", () => {
    const parsed = initiativeUpdateSchema.parse({
      ...valid,
      nextActions: [{ id: "n1", description: "d", owner: "JM", due: "9/1" }],
    });
    expect(parsed.nextActions[0].status).toBe("on_track");
  });

  it("rejects an unknown next action status", () => {
    expect(() =>
      initiativeUpdateSchema.parse({
        ...valid,
        nextActions: [{ id: "n1", description: "d", owner: "JM", due: "9/1", status: "nope" }],
      }),
    ).toThrow();
  });

  it("leaves timingAlert undefined when a row omits it", () => {
    const parsed = initiativeUpdateSchema.parse(valid);
    expect(parsed.methods[0].timingAlert).toBeUndefined();
    expect(parsed.nextActions[0].timingAlert).toBeUndefined();
  });

  it("accepts timingAlert on methods and next actions", () => {
    const parsed = initiativeUpdateSchema.parse({
      ...valid,
      methods: [{ ...valid.methods[0], timingAlert: true }],
      nextActions: [{ ...valid.nextActions[0], timingAlert: true }],
    });
    expect(parsed.methods[0].timingAlert).toBe(true);
    expect(parsed.nextActions[0].timingAlert).toBe(true);
  });

  it("rejects a non-boolean timingAlert", () => {
    expect(() =>
      initiativeUpdateSchema.parse({
        ...valid,
        methods: [{ ...valid.methods[0], timingAlert: "yes" }],
      }),
    ).toThrow();
  });
});
