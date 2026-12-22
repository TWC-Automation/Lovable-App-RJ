import { describe, expect, it } from "vitest";
import { parseIntakeResponse } from "@/lib/initiative-intake-prompt";
import { draftFromPayload } from "@/lib/initiativeIntake";
import { boxToPixels } from "@/lib/kpi-snip";
import { placeImage } from "@/lib/template-sheet/export-pdf";

const withBox = (box: unknown) =>
  JSON.stringify({ initiatives: [{ title: { text: "A", uncertain: [] }, pillarKpiBox: box }] });

describe("Pillar KPI auto-snip", () => {
  it("keeps a detected box and clamps it to the image", () => {
    const r = parseIntakeResponse(withBox({ image: 1, x: 0.6, y: -0.2, w: 0.8, h: 0.3 }));
    expect(r?.initiatives[0].pillarKpiBox).toEqual({ image: 1, x: 0.6, y: 0, w: 0.4, h: 0.3 });
  });

  it("drops a missing or tiny box", () => {
    expect(parseIntakeResponse(withBox(null))?.initiatives[0].pillarKpiBox).toBeNull();
    expect(parseIntakeResponse(withBox({ image: 0, x: 0.1, y: 0.1, w: 0.01, h: 0.5 }))?.initiatives[0].pillarKpiBox).toBeNull();
  });

  it("attaches the snip to the photo the box was found on", () => {
    const r = parseIntakeResponse(withBox({ image: 1, x: 0.5, y: 0.1, w: 0.4, h: 0.2 }));
    const draft = draftFromPayload(r!.initiatives[0], ["a.png", "b.png"]);
    expect(draft.pillarKpiSnip).toEqual({ sourcePath: "b.png", box: { x: 0.5, y: 0.1, w: 0.4, h: 0.2 }, auto: true });
  });

  it("converts the box to pixels", () => {
    expect(boxToPixels({ x: 0.5, y: 0.25, w: 0.5, h: 0.5 }, 1000, 800)).toEqual({ sx: 500, sy: 200, sw: 500, sh: 400 });
  });

  it("fits the picture inside the KPI box without stretching", () => {
    expect(placeImage({ width: 400, height: 100 }, 200, 100)).toEqual({ width: 200, height: 50 });
  });
});
