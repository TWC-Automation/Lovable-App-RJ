import { createServerFn } from "@tanstack/react-start";
import { requireAuth } from "@/integrations/firebase/auth-middleware";
import { z } from "zod";
import { failSafely } from "@/lib/serverErrors";
import { ensureAppState } from "@/lib/ensureAppState";
import { quarterLabel } from "@/lib/quarterSnapshot";

const LABEL_MISMATCH = "The typed quarter label does not match the quarter being reverted to.";

export const revertToQuarter = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        /** Explicit acknowledgement: reverting rewrites live content and discards newer locks. */
        confirm: z.literal(true),
        /** Typed confirmation, e.g. "Q2 2026". Verified server-side, not just in the UI. */
        confirmQuarterLabel: z.string().trim().min(1).max(20),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { db, userId } = context;
    const { assertAdmin, applySnapshot, savePreRevertDraft } =
      await import("@/lib/quarterRestore.server");

    await assertAdmin(db, userId);

    const { data: target, error: tErr } = await db
      .from("quarter_locks")
      .select("id, quarter, year, snapshot")
      .eq("id", data.id)
      .maybeSingle();
    if (tErr) failSafely("revertQuarter", tErr);
    if (!target) throw new Error("Archived quarter not found.");

    if (data.confirmQuarterLabel !== quarterLabel(target.quarter, target.year)) {
      throw new Error(LABEL_MISMATCH);
    }

    const state = await ensureAppState(db);

    // Safety copy first: everything live right now, so the revert can be undone.
    const draftId = await savePreRevertDraft(
      db,
      userId,
      state.current_quarter,
      state.current_year,
    );

    const restored = await applySnapshot(db, target.snapshot);

    // Delete the selected lock and any newer locks so the quarter can be re-locked.
    const { data: allLocks, error: listErr } = await db
      .from("quarter_locks")
      .select("id, quarter, year");
    if (listErr) failSafely("revertQuarter", listErr);
    const toDelete = (allLocks ?? [])
      .filter(
        (r) => r.year > target.year || (r.year === target.year && r.quarter >= target.quarter),
      )
      .map((r) => r.id);
    if (toDelete.length > 0) {
      const { error: delErr } = await db.from("quarter_locks").delete().in("id", toDelete);
      if (delErr) failSafely("revertQuarter", delErr);
    }

    return {
      currentQuarter: restored.quarter,
      currentYear: restored.year,
      deletedCount: toDelete.length,
      restoredCount: restored.restoredCount,
      removedCount: restored.removedCount,
      imagesRestored: restored.imagesRestored,
      draftId,
    };
  });

export interface QuarterDraftListItem {
  id: string;
  quarter: number;
  year: number;
  label: string;
  createdAt: string;
  initiativesCount: number;
  hasImages: boolean;
}

export const listQuarterDrafts = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }): Promise<QuarterDraftListItem[]> => {
    const { db, userId } = context;
    const { assertAdmin } = await import("@/lib/quarterRestore.server");
    await assertAdmin(db, userId);

    const { data, error } = await db
      .from("quarter_drafts")
      .select("id, quarter, year, label, created_at, snapshot")
      .order("created_at", { ascending: false });
    if (error) failSafely("revertQuarter", error);

    return (data ?? []).map((row) => {
      const snap = (row.snapshot ?? {}) as {
        initiatives?: unknown[];
        kpiImages?: unknown[];
      };
      return {
        id: row.id,
        quarter: row.quarter,
        year: row.year,
        label: row.label,
        createdAt: row.created_at,
        initiativesCount: Array.isArray(snap.initiatives) ? snap.initiatives.length : 0,
        hasImages: Array.isArray(snap.kpiImages),
      };
    });
  });

export const restoreQuarterDraft = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        confirm: z.literal(true),
        confirmQuarterLabel: z.string().trim().min(1).max(20),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { db, userId } = context;
    const { assertAdmin, applySnapshot, savePreRevertDraft } =
      await import("@/lib/quarterRestore.server");
    await assertAdmin(db, userId);

    const { data: draft, error } = await db
      .from("quarter_drafts")
      .select("id, quarter, year, snapshot")
      .eq("id", data.id)
      .maybeSingle();
    if (error) failSafely("revertQuarter", error);
    if (!draft) throw new Error("Draft not found.");

    if (data.confirmQuarterLabel !== quarterLabel(draft.quarter, draft.year)) {
      throw new Error(LABEL_MISMATCH);
    }

    const state = await ensureAppState(db);

    // Capture what is live now so restoring a draft is also undoable.
    await savePreRevertDraft(db, userId, state.current_quarter, state.current_year);

    const restored = await applySnapshot(db, draft.snapshot);

    const { error: delErr } = await db.from("quarter_drafts").delete().eq("id", draft.id);
    if (delErr) failSafely("revertQuarter", delErr);

    return {
      currentQuarter: restored.quarter,
      currentYear: restored.year,
      restoredCount: restored.restoredCount,
      removedCount: restored.removedCount,
      imagesRestored: restored.imagesRestored,
    };
  });
