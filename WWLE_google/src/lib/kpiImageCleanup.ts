import {
  fetchAllKpiImages,
  signedKpiUrl,
  uploadKpiFile,
  upsertKpiImage,
  type KpiImageRow,
} from "@/lib/kpiImages";
import { trimImageBlob } from "@/lib/imageTrim";

export interface CleanupProgress {
  current: number;
  total: number;
}

export interface CleanupResult {
  scanned: number;
  cleaned: number;
  failed: number;
}

async function cleanFile(
  slug: string,
  kpiId: string,
  kind: "original" | "stylized",
  storedUrl: string | null,
): Promise<string | null> {
  if (!storedUrl) return null;
  const signed = await signedKpiUrl(storedUrl);
  if (!signed) return null;
  const res = await fetch(signed);
  if (!res.ok) return null;
  const blob = await res.blob();
  const trimmed = await trimImageBlob(blob);
  // trimImageBlob returns the same instance when there is nothing to trim.
  if (trimmed === blob) return null;
  return await uploadKpiFile(slug, kpiId, kind, trimmed, "png");
}

/**
 * Re-processes every stored KPI chart image, trimming white padding and the
 * leftover PowerPoint chart frame that renders as a chopped-up border on the
 * slides. Images that need no change are left exactly as they are.
 */
export async function cleanupKpiImageBorders(
  onProgress?: (p: CleanupProgress) => void,
): Promise<CleanupResult> {
  const rows = await fetchAllKpiImages();
  let cleaned = 0;
  let failed = 0;

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    try {
      const [original, stylized] = await Promise.all([
        cleanFile(row.initiative_slug, row.kpi_id, "original", row.original_url),
        cleanFile(row.initiative_slug, row.kpi_id, "stylized", row.stylized_url),
      ]);
      if (original || stylized) {
        const next: KpiImageRow = {
          ...row,
          original_url: original ?? row.original_url,
          stylized_url: stylized ?? row.stylized_url,
        };
        await upsertKpiImage(next);
        cleaned += 1;
      }
    } catch (err) {
      console.error("Failed to clean KPI image", row.initiative_slug, row.kpi_id, err);
      failed += 1;
    }
    onProgress?.({ current: i + 1, total: rows.length });
  }

  return { scanned: rows.length, cleaned, failed };
}
