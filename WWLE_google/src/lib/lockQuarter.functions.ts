import { createServerFn } from "@tanstack/react-start";
import { requireAuth } from "@/integrations/firebase/auth-middleware";
import { z } from "zod";
import { nextQuarter } from "@/lib/quarter";
import { failSafely } from "@/lib/serverErrors";
import { ensureAppState } from "@/lib/ensureAppState";

export const lockAndAdvanceQuarter = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((input: unknown) =>
    z.object({ initiatives: z.array(z.unknown()).max(500) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { db, userId } = context;

    // Verify admin by reading the caller's own roles under RLS (users can read their own roles).
    // This is the server-side guard; the table policies additionally enforce admin via has_role.
    const { data: roleRow, error: roleErr } = await db
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "admin")
      .maybeSingle();
    if (roleErr) failSafely("lockQuarter", roleErr);
    if (!roleRow) throw new Error("Forbidden: admin role required.");

    const state = await ensureAppState(db);

    const { data: settings, error: settingsErr } = await db
      .from("app_state")
      .select("include_pillar_scorecards")
      .eq("id", true)
      .maybeSingle();
    if (settingsErr) failSafely("lockQuarter", settingsErr);

    const currentQuarter = state.current_quarter;
    const currentYear = state.current_year;

    // Record KPI chart images too, so a later revert can roll images back as well.
    const { data: images, error: imgErr } = await db
      .from("initiative_kpi_images")
      .select("initiative_slug, kpi_id, original_url, stylized_url, selected");
    if (imgErr) failSafely("lockQuarter", imgErr);

    const snapshot = {
      quarter: currentQuarter,
      year: currentYear,
      lockedAt: new Date().toISOString(),
      initiativesCount: Array.isArray(data.initiatives) ? data.initiatives.length : 0,
      initiatives: data.initiatives,
      includeSummaries: settings?.include_pillar_scorecards ?? true,
      kpiImages: (images ?? []).map((img) => ({
        initiativeSlug: img.initiative_slug,
        kpiId: img.kpi_id,
        originalUrl: img.original_url,
        stylizedUrl: img.stylized_url,
        selected: img.selected,
      })),
    } as unknown as import("@/integrations/firebase/types").Json;

    // Record the lock (unique on quarter+year; ignore duplicate error to allow re-lock idempotency).
    const { error: lockErr } = await db.from("quarter_locks").insert({
      quarter: currentQuarter,
      year: currentYear,
      locked_by: userId,
      snapshot,
    });
    if (lockErr && !lockErr.message.includes("duplicate")) {
      failSafely("lockQuarter", lockErr);
    }

    const { data: archived, error: archiveErr } = await db
      .from("quarter_locks")
      .select("id, snapshot")
      .eq("quarter", currentQuarter)
      .eq("year", currentYear)
      .maybeSingle();
    if (archiveErr || !archived)
      failSafely("lockQuarter", archiveErr ?? new Error("Archive not found"));

    const next = nextQuarter({ quarter: currentQuarter, year: currentYear });

    const { error: updateErr } = await db
      .from("app_state")
      .update({
        current_quarter: next.quarter,
        current_year: next.year,
        updated_at: new Date().toISOString(),
      })
      .eq("id", true);
    if (updateErr) failSafely("lockQuarter", updateErr);

    return {
      archiveId: archived.id,
      snapshot: archived.snapshot,
      lockedQuarter: currentQuarter,
      lockedYear: currentYear,
      currentQuarter: next.quarter,
      currentYear: next.year,
    };
  });
