import { z } from "zod";
import { methodSchema, nextActionSchema, kpiSchema } from "@/lib/initiatives/schema";

const statusSchema = z.enum(["complete", "on_track", "at_risk", "stopped"]);

/**
 * One initiative exactly as it existed when the quarter was locked.
 * Derived fields (code, codeNumber) are ignored on restore.
 */
export const snapshotInitiativeSchema = z.object({
  slug: z.string().trim().min(1).max(120),
  category: z.string().trim().min(1).max(120),
  subgroup: z.string().trim().max(120).default(""),
  title: z.string().trim().min(1).max(300),
  leader: z.string().trim().max(200).default(""),
  overallStatus: statusSchema,
  background: z.string().max(5000).default(""),
  goal: z.string().max(5000).default(""),
  currentResults: z.string().max(5000).default(""),
  methods: z.array(methodSchema).max(50).default([]),
  nextActions: z.array(nextActionSchema).max(50).default([]),
  kpis: z.array(kpiSchema).max(10).default([]),
  updatedBy: z.string().trim().max(200).default(""),
});

export const snapshotKpiImageSchema = z.object({
  initiativeSlug: z.string().trim().min(1).max(120),
  kpiId: z.string().trim().min(1).max(64),
  originalUrl: z.string().trim().min(1).max(2048),
  stylizedUrl: z.string().trim().max(2048).nullable().default(null),
  selected: z.enum(["original", "stylized"]).default("original"),
});

/**
 * Payload stored on quarter_locks.snapshot and quarter_drafts.snapshot.
 * `kpiImages` is absent on locks created before image rollback existed.
 */
export const quarterSnapshotSchema = z.object({
  quarter: z.number().int().min(1).max(4),
  year: z.number().int().min(2000).max(2100),
  lockedAt: z.string().optional(),
  initiatives: z.array(snapshotInitiativeSchema).max(500),
  kpiImages: z.array(snapshotKpiImageSchema).max(2000).optional(),
});

export type SnapshotInitiative = z.infer<typeof snapshotInitiativeSchema>;
export type SnapshotKpiImage = z.infer<typeof snapshotKpiImageSchema>;
export type QuarterSnapshot = z.infer<typeof quarterSnapshotSchema>;

export const SNAPSHOT_UNREADABLE =
  "The stored snapshot for this quarter cannot be read, so its content cannot be restored.";

export function parseQuarterSnapshot(raw: unknown): QuarterSnapshot {
  const result = quarterSnapshotSchema.safeParse(raw);
  if (!result.success) throw new Error(SNAPSHOT_UNREADABLE);
  return result.data;
}

/** Slugs that exist live but not in the snapshot — these are removed on restore. */
export function slugsToRemove(liveSlugs: string[], snapshotSlugs: string[]): string[] {
  const keep = new Set(snapshotSlugs);
  return liveSlugs.filter((slug) => !keep.has(slug));
}

export function quarterLabel(quarter: number, year: number): string {
  return `Q${quarter} ${year}`;
}
