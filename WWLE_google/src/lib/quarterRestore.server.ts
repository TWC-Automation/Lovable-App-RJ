import type { Db } from "@/integrations/firebase/db";
import type { Database, Json } from "@/integrations/firebase/types";
import { failSafely } from "@/lib/serverErrors";
import {
  parseQuarterSnapshot,
  quarterLabel,
  slugsToRemove,
  type QuarterSnapshot,
} from "@/lib/quarterSnapshot";

type Client = Db;

/** Captures the live initiative + KPI image state as a snapshot payload. */
export async function captureLiveSnapshot(
  db: Client,
  quarter: number,
  year: number,
): Promise<QuarterSnapshot> {
  const { data: rows, error } = await db
    .from("initiatives")
    .select("*")
    .order("sort_order", { ascending: true });
  if (error) failSafely("quarterRestore", error);

  const { data: images, error: imgErr } = await db
    .from("initiative_kpi_images")
    .select("initiative_slug, kpi_id, original_url, stylized_url, selected");
  if (imgErr) failSafely("quarterRestore", imgErr);

  return {
    quarter,
    year,
    lockedAt: new Date().toISOString(),
    initiatives: (rows ?? []).map((row) => ({
      slug: row.slug,
      category: row.category,
      subgroup: row.subgroup,
      title: row.title,
      leader: row.leader,
      overallStatus: row.overall_status as QuarterSnapshot["initiatives"][number]["overallStatus"],
      background: row.background,
      goal: row.goal,
      currentResults: row.current_results,
      methods: (row.methods ?? []) as unknown as QuarterSnapshot["initiatives"][number]["methods"],
      nextActions: (row.next_actions ??
        []) as unknown as QuarterSnapshot["initiatives"][number]["nextActions"],
      kpis: (row.kpis ?? []) as unknown as QuarterSnapshot["initiatives"][number]["kpis"],
      updatedBy: row.updated_by,
    })),
    kpiImages: (images ?? []).map((img) => ({
      initiativeSlug: img.initiative_slug,
      kpiId: img.kpi_id,
      originalUrl: img.original_url,
      stylizedUrl: img.stylized_url,
      selected: img.selected as "original" | "stylized",
    })),
  };
}

/** Stores the current live state as an admin-only draft so a restore can be undone. */
export async function savePreRevertDraft(
  db: Client,
  userId: string,
  quarter: number,
  year: number,
): Promise<string> {
  const snapshot = await captureLiveSnapshot(db, quarter, year);
  const { data, error } = await db
    .from("quarter_drafts")
    .insert({
      kind: "pre_revert",
      quarter,
      year,
      label: `State before reverting away from ${quarterLabel(quarter, year)}`,
      snapshot: snapshot as unknown as Json,
      created_by: userId,
    })
    .select("id")
    .maybeSingle();
  if (error) failSafely("quarterRestore", error);
  return data?.id ?? "";
}

export interface RestoreResult {
  quarter: number;
  year: number;
  restoredCount: number;
  removedCount: number;
  imagesRestored: boolean;
}

/**
 * Writes a snapshot back over the live tables: overwrites matching initiatives,
 * re-inserts ones that no longer exist, removes ones created after the snapshot,
 * and rolls KPI images back when the snapshot recorded them.
 */
export async function applySnapshot(db: Client, raw: unknown): Promise<RestoreResult> {
  const snapshot = parseQuarterSnapshot(raw);

  const { data: liveRows, error: liveErr } = await db.from("initiatives").select("slug");
  if (liveErr) failSafely("quarterRestore", liveErr);
  const liveSlugs = (liveRows ?? []).map((r) => r.slug);
  const snapshotSlugs = snapshot.initiatives.map((i) => i.slug);
  const removeSlugs = slugsToRemove(liveSlugs, snapshotSlugs);

  const payload = snapshot.initiatives.map((i, index) => ({
    slug: i.slug,
    category: i.category,
    subgroup: i.subgroup,
    title: i.title,
    leader: i.leader,
    overall_status: i.overallStatus,
    background: i.background,
    goal: i.goal,
    current_results: i.currentResults,
    methods: i.methods as unknown as Json,
    next_actions: i.nextActions as unknown as Json,
    kpis: i.kpis as unknown as Json,
    updated_by: i.updatedBy,
    sort_order: index,
  }));

  if (payload.length > 0) {
    const { error: upsertErr } = await db
      .from("initiatives")
      .upsert(payload, { onConflict: "slug" });
    if (upsertErr) failSafely("quarterRestore", upsertErr);
  }

  if (removeSlugs.length > 0) {
    const { error: delErr } = await db.from("initiatives").delete().in("slug", removeSlugs);
    if (delErr) failSafely("quarterRestore", delErr);
  }

  const imagesRestored = Array.isArray(snapshot.kpiImages);
  if (imagesRestored) {
    const { error: imgDelErr } = await db
      .from("initiative_kpi_images")
      .delete()
      .neq("initiative_slug", "");
    if (imgDelErr) failSafely("quarterRestore", imgDelErr);
    const imageRows = (snapshot.kpiImages ?? []).map((img) => ({
      initiative_slug: img.initiativeSlug,
      kpi_id: img.kpiId,
      original_url: img.originalUrl,
      stylized_url: img.stylizedUrl,
      selected: img.selected,
    }));
    if (imageRows.length > 0) {
      const { error: imgInsErr } = await db.from("initiative_kpi_images").insert(imageRows);
      if (imgInsErr) failSafely("quarterRestore", imgInsErr);
    }
  }

  const { error: stateErr } = await db
    .from("app_state")
    .update({
      current_quarter: snapshot.quarter,
      current_year: snapshot.year,
      updated_at: new Date().toISOString(),
    })
    .eq("id", true);
  if (stateErr) failSafely("quarterRestore", stateErr);

  return {
    quarter: snapshot.quarter,
    year: snapshot.year,
    restoredCount: payload.length,
    removedCount: removeSlugs.length,
    imagesRestored,
  };
}

/** Shared admin guard: reads the caller's own role row under RLS. */
export async function assertAdmin(db: Client, userId: string): Promise<void> {
  const { data, error } = await db
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "admin")
    .maybeSingle();
  if (error) failSafely("quarterRestore", error);
  if (!data) throw new Error("Forbidden: admin role required.");
}
