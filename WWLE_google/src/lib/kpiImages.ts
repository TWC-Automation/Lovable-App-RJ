import { deleteFile, existingFileUrl, uploadFile } from "@/lib/fileClient";
import {
  deleteKpiImageRow,
  getKpiImageRow,
  listKpiImageRows,
  listLockedKpiPaths,
  upsertKpiImageRow,
} from "@/lib/data.functions";
import { KPI_FOLDER, legacyStoragePath } from "@/lib/storagePaths";

export interface KpiImageRow {
  initiative_slug: string;
  kpi_id: string;
  original_url: string;
  stylized_url: string | null;
  selected: "original" | "stylized";
}

function extractStoragePath(url: string): string | null {
  return url.startsWith("http") ? legacyStoragePath(url, KPI_FOLDER) : url;
}

/** Download URLs are stable per object, so cache them for the session. */
const urlCache = new Map<string, Promise<string | null>>();

/**
 * Resolves a stored KPI file reference (bucket-relative path) to a URL the
 * browser can render. Non-storage URLs are returned unchanged.
 */
export async function signedKpiUrl(url: string | null | undefined): Promise<string | null> {
  if (!url) return null;
  const path = extractStoragePath(url);
  if (!path) return url;
  let pending = urlCache.get(path);
  if (!pending) {
    pending = existingFileUrl(KPI_FOLDER, path).then((resolved) => {
      if (!resolved) urlCache.delete(path);
      return resolved;
    });
    urlCache.set(path, pending);
  }
  return pending;
}

export async function fetchKpiImage(slug: string, kpiId: string): Promise<KpiImageRow | null> {
  return (await getKpiImageRow({ data: { slug, kpiId } })) as KpiImageRow | null;
}

export async function fetchAllKpiImages(): Promise<KpiImageRow[]> {
  return (await listKpiImageRows()) as KpiImageRow[];
}

export async function uploadKpiFile(
  slug: string,
  kpiId: string,
  kind: "original" | "stylized",
  file: Blob,
  extension: string,
): Promise<string> {
  const path = `${slug}/${kpiId}/${kind}-${Date.now()}.${extension}`;
  await uploadFile(KPI_FOLDER, path, file);
  return path;
}

export async function upsertKpiImage(row: KpiImageRow): Promise<KpiImageRow> {
  return (await upsertKpiImageRow({ data: row })) as KpiImageRow;
}

/** Removes stored KPI files (best effort). */
export async function removeKpiFiles(paths: string[]): Promise<void> {
  await Promise.all(
    paths.map((p) =>
      deleteFile(KPI_FOLDER, p).catch((e) => console.error("Failed to remove KPI file", p, e)),
    ),
  );
}

export async function deleteKpiImage(slug: string, kpiId: string, urls: string[]): Promise<void> {
  const candidates = urls.map(extractStoragePath).filter((p): p is string => !!p);
  if (candidates.length > 0) {
    // If the check fails, keep the files rather than risk breaking a past quarter.
    const locked = await listLockedKpiPaths()
      .then((list) => new Set(list))
      .catch(() => null);
    const paths = locked ? candidates.filter((p) => !locked.has(p)) : [];
    if (paths.length > 0) await removeKpiFiles(paths);
  }
  await deleteKpiImageRow({ data: { slug, kpiId } });
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const [meta, b64] = dataUrl.split(",");
  const mime = /data:(.*?);base64/.exec(meta)?.[1] ?? "image/png";
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

/** Clean up only staging uploads that no live initiative or locked quarter uses. */
export async function removeUnusedKpiFiles(paths: string[]): Promise<void> {
  if (!paths.length) return;
  try {
    const [rows, locked] = await Promise.all([fetchAllKpiImages(), listLockedKpiPaths()]);
    const used = new Set([
      ...locked,
      ...rows.flatMap((row) => [row.original_url, row.stylized_url]).filter(Boolean),
    ]);
    await removeKpiFiles(paths.filter((path) => !used.has(path)));
  } catch (error) {
    // Retain files if references cannot be checked, including an uncertain save outcome.
    console.error("Could not verify staging image cleanup", error);
  }
}
