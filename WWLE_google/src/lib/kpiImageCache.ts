import { fetchAllKpiImages, signedKpiUrl, type KpiImageRow } from "@/lib/kpiImages";
import { hasKpiImageOverride, overrideRows } from "@/lib/kpi-image-override";

/**
 * In-memory cache of KPI chart images as inline data URLs, keyed by
 * `${initiativeSlug}|${kpiId}`. Only populated for the duration of a PDF
 * export: rendering ~45 offscreen slides would otherwise re-query the
 * database, re-sign a storage URL and re-download each chart per slide.
 */
const cache = new Map<string, string>();
let frozen = false;

export function isKpiImageCacheActive() {
  return frozen;
}
export function cachedKpiImageInputs() {
  return Object.fromEntries(cache);
}

function key(slug: string, kpiId: string): string {
  return `${slug}|${kpiId}`;
}

export function getCachedKpiImage(
  slug: string | undefined,
  kpiId: string | undefined,
): string | null {
  if (!slug || !kpiId) return null;
  return cache.get(key(slug, kpiId)) ?? null;
}

export function clearKpiImageCache(): void {
  cache.clear();
  frozen = false;
}

async function toDataUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

/** Runs `task` over `items` with at most `limit` in flight. */
async function mapWithLimit<T>(
  items: T[],
  limit: number,
  task: (item: T) => Promise<void>,
): Promise<void> {
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next;
      next += 1;
      await task(items[index]);
    }
  });
  // Finish every worker before export cleanup clears the shared cache.
  const results = await Promise.allSettled(workers);
  const failed = results.find((result) => result.status === "rejected");
  if (failed?.status === "rejected") throw failed.reason;
}

/**
 * Loads every KPI chart image once, up front, so slide rendering during an
 * export is purely local. Explicit snapshot rows fail on missing images so an
 * incomplete presentation cannot become the saved version. Legacy callers
 * without a snapshot retain the per-slide fallback.
 */
export async function preloadKpiImages(snapshotRows?: KpiImageRow[]): Promise<number> {
  let rows: Awaited<ReturnType<typeof fetchAllKpiImages>>;
  try {
    // An open archived quarter exports its saved charts, not today's.
    rows = snapshotRows ?? (hasKpiImageOverride() ? overrideRows() : await fetchAllKpiImages());
  } catch (err) {
    console.error("Failed to preload KPI images", err);
    return 0;
  }

  await mapWithLimit(rows, 6, async (row) => {
    const stored =
      row.selected === "stylized" && row.stylized_url ? row.stylized_url : row.original_url;
    const signed = await signedKpiUrl(stored);
    if (!signed) {
      if (snapshotRows) throw new Error("A KPI image could not be loaded. Please retry export.");
      return;
    }
    const dataUrl = await toDataUrl(signed);
    if (dataUrl) cache.set(key(row.initiative_slug, row.kpi_id), dataUrl);
    else if (snapshotRows) throw new Error("A KPI image could not be loaded. Please retry export.");
  });

  frozen = snapshotRows !== undefined;
  return cache.size;
}
