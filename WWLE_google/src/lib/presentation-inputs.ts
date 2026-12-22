import { z } from "zod";
import type { Initiative } from "@/lib/initiatives/model";
import type { KpiImageRow } from "@/lib/kpiImages";

// Bump when slide layout, assets, or summary prompts change.
export const PRESENTATION_VERSION = "2";

export const presentationInputsSchema = z
  .object({
    archiveId: z.string().uuid().optional(),
    quarter: z.number().int().min(1).max(4),
    year: z.number().int().min(2000).max(9999),
    templateVersion: z.string().regex(/^[a-zA-Z0-9._-]{1,80}$/),
    includeSummaries: z.boolean(),
    initiatives: z.array(z.record(z.unknown())).min(1).max(1000),
    kpiImages: z
      .array(
        z.object({
          initiative_slug: z.string().max(200),
          kpi_id: z.string().max(200),
          original_url: z.string().max(4096),
          stylized_url: z.string().max(4096).nullable(),
          selected: z.enum(["original", "stylized"]),
        }),
      )
      .max(10000),
  })
  .strict();

export interface PresentationInputs {
  archiveId?: string;
  quarter: number;
  year: number;
  templateVersion: string;
  includeSummaries: boolean;
  initiatives: Initiative[];
  kpiImages: KpiImageRow[];
}

/** Object key order is immaterial; array order determines slide/row order. */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(value, (_key, item) =>
    item && typeof item === "object" && !Array.isArray(item)
      ? Object.fromEntries(
          Object.keys(item)
            .sort()
            .map((key) => [key, item[key]]),
        )
      : item,
  );
}

/** Only chart rows used by these slides belong to the presentation inputs. */
export function presentationImages(
  initiatives: Pick<Initiative, "slug" | "kpis">[],
  rows: KpiImageRow[],
) {
  return rows
    .filter((row) =>
      initiatives.some(
        (initiative) =>
          initiative.slug === row.initiative_slug &&
          initiative.kpis.some((kpi) => kpi.id === row.kpi_id),
      ),
    )
    .sort(
      (a, b) =>
        a.initiative_slug.localeCompare(b.initiative_slug) || a.kpi_id.localeCompare(b.kpi_id),
    );
}
