import type { KpiImageRow } from "@/lib/kpiImages";

/** Chart entry as stored on a locked quarter's snapshot. */
export interface SnapshotKpiImageEntry {
  initiativeSlug: string;
  kpiId: string;
  originalUrl: string;
  stylizedUrl: string | null;
  selected: string;
}

/**
 * While an archived quarter is open, charts must come from its saved copy,
 * never from today's live charts. `rows` is null when the quarter recorded
 * no chart list (older locks), meaning "show no uploaded charts".
 */
interface Override {
  rows: KpiImageRow[] | null;
}

let active: Override | null = null;

export function snapshotEntriesToRows(entries: unknown): KpiImageRow[] | null {
  if (!Array.isArray(entries)) return null;
  return entries
    .filter((e): e is SnapshotKpiImageEntry => {
      if (typeof e !== "object" || e === null) return false;
      const r = e as Record<string, unknown>;
      return (
        typeof r.initiativeSlug === "string" &&
        typeof r.kpiId === "string" &&
        typeof r.originalUrl === "string"
      );
    })
    .map((e) => ({
      initiative_slug: e.initiativeSlug,
      kpi_id: e.kpiId,
      original_url: e.originalUrl,
      stylized_url: e.stylizedUrl ?? null,
      selected: e.selected === "stylized" ? "stylized" : "original",
    }));
}

export function setKpiImageOverride(rows: KpiImageRow[] | null): void {
  active = { rows };
}

export function clearKpiImageOverride(): void {
  active = null;
}

export function hasKpiImageOverride(): boolean {
  return active !== null;
}

/** All rows for the active override ([] when the quarter saved no charts). */
export function overrideRows(): KpiImageRow[] {
  return active?.rows ?? [];
}

/** Looks up one chart in the active override; null when not recorded. */
export function findOverrideRow(slug: string, kpiId: string): KpiImageRow | null {
  return overrideRows().find((r) => r.initiative_slug === slug && r.kpi_id === kpiId) ?? null;
}

/** Storage paths a locked quarter still points at; these must never be deleted. */
export function referencedPaths(snapshotsKpiImages: unknown[]): Set<string> {
  const out = new Set<string>();
  for (const list of snapshotsKpiImages) {
    for (const r of snapshotEntriesToRows(list) ?? []) {
      out.add(r.original_url);
      if (r.stylized_url) out.add(r.stylized_url);
    }
  }
  return out;
}
