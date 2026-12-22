import { describe, expect, it } from "vitest";
import { addZoomPane, removeZoomPane } from "../zoom-panes";

describe("zoom panes", () => {
  it("adds a second pane side by side", () => {
    expect(addZoomPane(["kpi"], "currentResults")).toEqual(["kpi", "currentResults"]);
  });
  it("swaps the second pane when two are shown (max 2)", () => {
    expect(addZoomPane(["kpi", "methods"], "context")).toEqual(["kpi", "context"]);
  });
  it("does not duplicate a pane", () => {
    expect(addZoomPane(["kpi", "methods"], "methods")).toEqual(["kpi", "methods"]);
  });
  it("removing a pane leaves the other one", () => {
    expect(removeZoomPane(["kpi", "methods"], "kpi")).toEqual(["methods"]);
  });
});
