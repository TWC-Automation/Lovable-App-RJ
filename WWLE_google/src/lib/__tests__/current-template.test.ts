import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/initiatives/service", () => ({ fetchInitiatives: vi.fn(async () => []) }));
vi.mock("@/lib/pillar-info/service", () => ({
  fetchPillarInfo: vi.fn(async () => []),
  pillarInfoMap: vi.fn(() => ({})),
}));
vi.mock("@/lib/template-sheet/build", () => ({
  buildPillarSheets: vi.fn(() => [{ id: "sheet" }]),
}));

import { getCurrentTemplateSheets } from "@/lib/template-sheet/current";
import { buildPillarSheets } from "@/lib/template-sheet/build";

describe("getCurrentTemplateSheets", () => {
  it("builds sheets from the live initiatives, same as the Builder", async () => {
    const sheets = await getCurrentTemplateSheets();
    expect(buildPillarSheets).toHaveBeenCalledWith([], {});
    expect(sheets).toEqual([{ id: "sheet" }]);
  });
});
