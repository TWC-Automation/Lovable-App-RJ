import { describe, expect, it } from "vitest";
import { parseStatusFilter } from "@/lib/use-status-filter";

describe("parseStatusFilter", () => {
  it("returns null for missing or unknown values", () => {
    expect(parseStatusFilter(null)).toBeNull();
    expect(parseStatusFilter("")).toBeNull();
    expect(parseStatusFilter("archived")).toBeNull();
  });

  it("passes through known statuses", () => {
    expect(parseStatusFilter("at_risk")).toBe("at_risk");
    expect(parseStatusFilter("complete")).toBe("complete");
    expect(parseStatusFilter("on_track")).toBe("on_track");
    expect(parseStatusFilter("stopped")).toBe("stopped");
  });
});
