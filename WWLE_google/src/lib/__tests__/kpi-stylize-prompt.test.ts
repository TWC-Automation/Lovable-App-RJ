import { describe, expect, it } from "vitest";
import { buildStylizePrompt, FEEDBACK_MAX_LENGTH } from "@/lib/kpi-stylize-prompt";

describe("buildStylizePrompt", () => {
  it("asks for a full restyle when there is no feedback", () => {
    const prompt = buildStylizePrompt();
    expect(prompt).toContain("Redraw this chart");
    expect(prompt).toContain("#046A38");
  });

  it("treats blank feedback as no feedback", () => {
    expect(buildStylizePrompt("   ")).toBe(buildStylizePrompt());
  });

  it("applies only the requested change when feedback is given", () => {
    const prompt = buildStylizePrompt("remove one line");
    expect(prompt).toContain('"remove one line"');
    expect(prompt).toContain("Change nothing else");
    expect(prompt).not.toContain("Redraw this chart");
  });

  it("caps overly long feedback", () => {
    const prompt = buildStylizePrompt("x".repeat(FEEDBACK_MAX_LENGTH + 50));
    expect(prompt).toContain(`"${"x".repeat(FEEDBACK_MAX_LENGTH)}"`);
  });
});
