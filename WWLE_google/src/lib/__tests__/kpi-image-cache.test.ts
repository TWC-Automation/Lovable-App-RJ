import { afterEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ all: vi.fn(), signed: vi.fn() }));
vi.mock("@/lib/kpiImages", () => ({ fetchAllKpiImages: mocks.all, signedKpiUrl: mocks.signed }));
import { clearKpiImageCache, isKpiImageCacheActive, preloadKpiImages } from "../kpiImageCache";
afterEach(() => {
  clearKpiImageCache();
  vi.clearAllMocks();
});
it("freezes an empty chart snapshot without reading live images", async () => {
  expect(await preloadKpiImages([])).toBe(0);
  expect(isKpiImageCacheActive()).toBe(true);
  expect(mocks.all).not.toHaveBeenCalled();
});
it("waits for all chart workers before rejecting an incomplete snapshot", async () => {
  let finish!: (value: null) => void;
  mocks.signed.mockResolvedValueOnce(null).mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const rows = ["a", "b"].map((kpi_id) => ({
    initiative_slug: "test",
    kpi_id,
    original_url: `${kpi_id}.png`,
    stylized_url: null,
    selected: "original" as const,
  }));
  let settled = false;
  const pending = preloadKpiImages(rows).catch((error: Error) => {
    settled = true;
    return error;
  });
  await Promise.resolve();
  await Promise.resolve();
  expect(settled).toBe(false);
  finish(null);
  expect(await pending).toBeInstanceOf(Error);
  expect(isKpiImageCacheActive()).toBe(false);
});
