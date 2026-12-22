import { KpiImageDraftContext } from "@/lib/kpi-image-draft";
import { useEffect, useState, useCallback, useContext } from "react";
import { fetchKpiImage, signedKpiUrl, type KpiImageRow } from "@/lib/kpiImages";
import { getCachedKpiImage, isKpiImageCacheActive } from "@/lib/kpiImageCache";
import { findOverrideRow, hasKpiImageOverride } from "@/lib/kpi-image-override";

export interface KpiImageUrls {
  original: string | null;
  stylized: string | null;
}

/**
 * Loads the KPI image row plus short-lived signed URLs for its files.
 * The `kpi-images` bucket is private, so raw stored URLs are never renderable.
 */
export function useKpiImage(slug: string | undefined, kpiId: string | undefined) {
  const [row, setRow] = useState<KpiImageRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [urls, setUrls] = useState<KpiImageUrls>({ original: null, stylized: null });

  const refresh = useCallback(async () => {
    if (!slug || !kpiId) {
      setRow(null);
      setLoading(false);
      return;
    }
    // During a PDF export the chart is already in memory as inline data,
    // so skip the database + signed-URL round trips entirely.
    if (isKpiImageCacheActive() || getCachedKpiImage(slug, kpiId)) {
      setLoading(false);
      return;
    }
    // Archived quarter open: use its saved chart, never today's.
    if (hasKpiImageOverride()) {
      setRow(findOverrideRow(slug, kpiId));
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const r = await fetchKpiImage(slug, kpiId);
      setRow(r);
    } catch (e) {
      console.error("Failed to fetch KPI image", e);
      setRow(null);
    } finally {
      setLoading(false);
    }
  }, [slug, kpiId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const drafts = useContext(KpiImageDraftContext);
  const draftKey = `${slug}|${kpiId}`;
  const hasDraft = Object.prototype.hasOwnProperty.call(drafts, draftKey);
  const visibleRow = hasDraft ? drafts[draftKey] : row;
  const originalUrl = visibleRow?.original_url ?? null;
  const stylizedUrl = visibleRow?.stylized_url ?? null;

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const [original, stylized] = await Promise.all([
        signedKpiUrl(originalUrl),
        signedKpiUrl(stylizedUrl),
      ]);
      if (!cancelled) setUrls({ original, stylized });
    })();
    return () => {
      cancelled = true;
    };
  }, [originalUrl, stylizedUrl]);

  const cached = getCachedKpiImage(slug, kpiId);
  const displayUrl =
    (hasDraft ? null : cached) ??
    (visibleRow?.selected === "stylized" && urls.stylized ? urls.stylized : urls.original);

  return { row: visibleRow, loading, refresh, setRow, urls, displayUrl };
}
