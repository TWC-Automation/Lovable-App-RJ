import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireAuth } from "@/integrations/firebase/auth-middleware";
import { failSafely } from "@/lib/serverErrors";
import type { Db } from "@/integrations/firebase/db";
import { ensureAppState } from "@/lib/ensureAppState";
import type { Database, Json } from "@/integrations/firebase/types";

type DbClient = Db;
import type { IntakeDraft } from "@/lib/initiativeIntake";
import { splitForPublish, type DraftRecord } from "@/lib/initiative-drafts";

const FORBIDDEN = "Only site admins can work on next year's draft.";
const YEAR_MISMATCH = "The typed year does not match the draft year being published.";

const yearSchema = z.number().int().min(2000).max(2100);

type DraftRow = {
  id: string;
  target_year: number;
  payload: unknown;
  source_paths: string[] | null;
  published_slug: string | null;
  published_at: string | null;
  updated_at: string;
};

const toRecord = (row: DraftRow): DraftRecord => ({
  id: row.id,
  targetYear: row.target_year,
  draft: row.payload as IntakeDraft,
  sourcePaths: row.source_paths ?? [],
  publishedSlug: row.published_slug,
  publishedAt: row.published_at,
  updatedAt: row.updated_at,
});

/** Users may read their own roles, so the admin check runs under plain RLS. */
async function assertAdmin(db: DbClient, userId: string): Promise<void> {
  const { data, error } = await db
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "admin")
    .maybeSingle();
  if (error) failSafely("initiativeDrafts", error);
  if (!data) throw new Error(FORBIDDEN);
}

export const listDrafts = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }): Promise<DraftRecord[]> => {
    const { db, userId } = context;
    await assertAdmin(db, userId);
    const { data, error } = await db
      .from("initiative_drafts")
      .select("id, target_year, payload, source_paths, published_slug, published_at, updated_at")
      .order("created_at", { ascending: true });
    if (error) failSafely("initiativeDrafts", error);
    return (data ?? []).map((row) => toRecord(row as DraftRow));
  });

export const upsertDraft = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid().optional(),
        targetYear: yearSchema,
        payload: z.unknown(),
        sourcePaths: z.array(z.string().trim().max(2048)).max(20).default([]),
      })
      .parse(input),
  )
  .handler(async ({ data, context }): Promise<{ id: string }> => {
    const { db, userId } = context;
    await assertAdmin(db, userId);

    const row = {
      target_year: data.targetYear,
      payload: data.payload as Json,
      source_paths: data.sourcePaths,
      updated_by: userId,
    };

    if (data.id) {
      const { error } = await db.from("initiative_drafts").update(row).eq("id", data.id);
      if (error) failSafely("initiativeDrafts", error);
      return { id: data.id };
    }

    const { data: inserted, error } = await db
      .from("initiative_drafts")
      .insert({ ...row, created_by: userId })
      .select("id")
      .maybeSingle();
    if (error) failSafely("initiativeDrafts", error);
    return { id: inserted?.id ?? "" };
  });

export const deleteDraft = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { db, userId } = context;
    await assertAdmin(db, userId);
    const { error } = await db.from("initiative_drafts").delete().eq("id", data.id);
    if (error) failSafely("initiativeDrafts", error);
    return { deleted: true };
  });

function slugify(title: string): string {
  const base = title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);
  return base || "initiative";
}

function unique(base: string, taken: Set<string>): string {
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}-${n}`)) n += 1;
  return `${base}-${n}`;
}

const initiativeFields = (draft: IntakeDraft, updatedBy: string) => ({
  category: draft.category,
  subgroup: draft.subgroup,
  title: draft.title.text.trim(),
  leader: draft.leader.text,
  background: draft.background.text,
  goal: draft.goal.text,
  methods: draft.methods.map((r) => ({
    id: r.id,
    status: r.status,
    description: r.description.text,
    owner: r.owner.text,
    timing: r.timing.text,
    controlItem: r.controlItem.text,
    supportingMembers: r.supportingMembers.text,
    signOffs: "",
  })) as unknown as Json,
  next_actions: draft.nextActions.map((r) => ({
    id: r.id,
    description: r.description.text,
    owner: r.owner.text,
    due: r.timing.text,
    status: r.status,
  })) as unknown as Json,
  updated_by: updatedBy,
});

export interface PublishDraftYearResult {
  firstPublish: boolean;
  added: number;
  updated: number;
  skipped: string[];
  archivedQuarterLabel: string | null;
}

/**
 * Publishes (or republishes) the saved draft year. The first publish archives
 * the live year and replaces it; later publishes only add new initiatives and
 * update the ones that came from a draft, leaving everything else untouched.
 */
export const publishDraftYear = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        targetYear: yearSchema,
        /** Typed confirmation of the year, verified server-side. */
        confirmYear: z.string().trim().min(1).max(10),
      })
      .parse(input),
  )
  .handler(async ({ data, context }): Promise<PublishDraftYearResult> => {
    const { db, claims, userId } = context;
    await assertAdmin(db, userId);

    if (data.confirmYear !== String(data.targetYear)) throw new Error(YEAR_MISMATCH);

    const { data: draftRows, error: draftErr } = await db
      .from("initiative_drafts")
      .select("id, target_year, payload, source_paths, published_slug, published_at, updated_at")
      .eq("target_year", data.targetYear)
      .order("created_at", { ascending: true });
    if (draftErr) failSafely("initiativeDrafts", draftErr);

    const records = (draftRows ?? []).map((row) => toRecord(row as DraftRow));
    const { ready, skipped } = splitForPublish(records);
    if (ready.length === 0) {
      throw new Error(
        "No draft is ready to publish yet. Every initiative needs a title, a pillar and no unresolved highlights.",
      );
    }

    const { data: publishRow, error: publishErr } = await db
      .from("draft_year_publishes")
      .select("target_year, first_published_at")
      .eq("target_year", data.targetYear)
      .maybeSingle();
    if (publishErr) failSafely("initiativeDrafts", publishErr);

    const firstPublish = !publishRow;
    let archivedQuarterLabel: string | null = null;

    if (firstPublish) {
      const { captureLiveSnapshot } = await import("@/lib/quarterRestore.server");

      const state = await ensureAppState(db);

      // Safety copy of everything live, so the previous year can be restored.
      const snapshot = await captureLiveSnapshot(
        db,
        state.current_quarter,
        state.current_year,
      );
      // One archive row per quarter; if that quarter was already locked, keep it.
      const { data: lock, error: lockErr } = await db
        .from("quarter_locks")
        .insert({
          quarter: state.current_quarter,
          year: state.current_year,
          locked_by: userId,
          snapshot: snapshot as unknown as Json,
        })
        .select("id")
        .maybeSingle();
      let lockId = lock?.id ?? null;
      if (lockErr) {
        const isDuplicate = (lockErr as { code?: string }).code === "23505";
        if (!isDuplicate) failSafely("initiativeDrafts", lockErr);
        const { data: prior } = await db
          .from("quarter_locks")
          .select("id")
          .eq("quarter", state.current_quarter)
          .eq("year", state.current_year)
          .maybeSingle();
        lockId = prior?.id ?? null;
      }
      archivedQuarterLabel = `Q${state.current_quarter} ${state.current_year}`;

      // Replace the live year with the new one.
      const { error: imgDelErr } = await db
        .from("initiative_kpi_images")
        .delete()
        .neq("initiative_slug", "");
      if (imgDelErr) failSafely("initiativeDrafts", imgDelErr);

      const { error: initDelErr } = await db.from("initiatives").delete().neq("slug", "");
      if (initDelErr) failSafely("initiativeDrafts", initDelErr);

      const { error: advanceErr } = await db
        .from("app_state")
        .update({
          current_quarter: 1,
          current_year: data.targetYear,
          updated_at: new Date().toISOString(),
        })
        .eq("id", true);
      if (advanceErr) failSafely("initiativeDrafts", advanceErr);

      const { error: markErr } = await db.from("draft_year_publishes").insert({
        target_year: data.targetYear,
        archive_lock_id: lockId,
        published_by: userId,
      });
      if (markErr) failSafely("initiativeDrafts", markErr);
    }

    const { data: existing, error: existingErr } = await db
      .from("initiatives")
      .select("slug, category, sort_order");
    if (existingErr) failSafely("initiativeDrafts", existingErr);

    const liveSlugs = new Set((existing ?? []).map((r) => r.slug));
    const takenSlugs = new Set(liveSlugs);
    const maxSort = new Map<string, number>();
    for (const row of existing ?? []) {
      const current = maxSort.get(row.category) ?? 0;
      if (row.sort_order > current) maxSort.set(row.category, row.sort_order);
    }

    const updatedBy = (claims.email as string | undefined) || "unknown";
    const publishedAt = new Date().toISOString();
    let added = 0;
    let updated = 0;

    for (const record of ready) {
      const fields = initiativeFields(record.draft, updatedBy);
      const isLive = !!record.publishedSlug && liveSlugs.has(record.publishedSlug);

      if (isLive) {
        // Leave quarterly progress (current results, KPI charts) alone.
        const { error } = await db
          .from("initiatives")
          .update(fields)
          .eq("slug", record.publishedSlug as string);
        if (error) failSafely("initiativeDrafts", error);
        updated += 1;
      } else {
        const slug = unique(slugify(fields.title), takenSlugs);
        takenSlugs.add(slug);
        const nextSort = (maxSort.get(fields.category) ?? 0) + 1;
        maxSort.set(fields.category, nextSort);
        const { error } = await db.from("initiatives").insert({
          ...fields,
          slug,
          overall_status: "on_track",
          current_results: "",
          kpis: [] as unknown as Json,
          sort_order: nextSort,
        });
        if (error) failSafely("initiativeDrafts", error);
        record.publishedSlug = slug;
        added += 1;
      }

      const { error: stampErr } = await db
        .from("initiative_drafts")
        .update({ published_slug: record.publishedSlug, published_at: publishedAt })
        .eq("id", record.id);
      if (stampErr) failSafely("initiativeDrafts", stampErr);
    }

    // Pillar goal statement and KPI text are shared by a whole pillar.
    const byCategory = new Map<string, { goal_statement: string; kpis: string }>();
    for (const record of ready) {
      const goalStatement = record.draft.pillarGoal.text.trim();
      const kpis = record.draft.pillarKpis.text.trim();
      if (!record.draft.category || (!goalStatement && !kpis)) continue;
      byCategory.set(record.draft.category, { goal_statement: goalStatement, kpis });
    }
    if (byCategory.size > 0) {
      const rows = [...byCategory].map(([category, info]) => ({
        category,
        ...info,
        updated_by: updatedBy,
      }));
      const { error } = await db
        .from("pillar_info")
        .upsert(rows, { onConflict: "category" });
      if (error) failSafely("initiativeDrafts", error);
    }

    // Frozen "as published" copy used by the Export menu for every member.
    const { error: snapErr } = await db.from("published_template_snapshots").upsert(
      {
        target_year: data.targetYear,
        published_at: publishedAt,
        published_by: userId,
        drafts: ready.map((r) => ({ draft: r.draft, sourcePaths: r.sourcePaths })) as unknown as Json,
        source_paths: [...new Set(ready.flatMap((r) => r.sourcePaths))],
      },
      { onConflict: "target_year" },
    );
    if (snapErr) failSafely("initiativeDrafts", snapErr);

    return { firstPublish, added, updated, skipped, archivedQuarterLabel };
  });
