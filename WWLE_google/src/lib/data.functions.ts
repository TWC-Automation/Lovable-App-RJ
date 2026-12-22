// Server functions for the reads/writes the browser used to do directly
// against Supabase (protected there by RLS). Same rules, enforced here:
//   members: read everything, edit KPI images
//   admins:  change app settings
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { assertAdminContext, requireAuth } from "@/integrations/firebase/auth-middleware";
import { failSafely } from "@/lib/serverErrors";
import { ensureAppState } from "@/lib/ensureAppState";
import { referencedPaths } from "@/lib/kpi-image-override";

// ---- access -----------------------------------------------------------------

export const getMyAccess = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }) => ({ userId: context.userId, isAdmin: context.isAdmin }));

// ---- app_state --------------------------------------------------------------

export const getAppStateRow = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.db
      .from("app_state")
      .select(
        "current_quarter, current_year, include_pillar_scorecards, slide_timer_enabled, slide_timer_style",
      )
      .eq("id", true)
      .maybeSingle();
    if (error) failSafely("appState", error);
    return (data ?? null) as {
      current_quarter: number;
      current_year: number;
      include_pillar_scorecards: boolean;
      slide_timer_enabled: boolean;
      slide_timer_style: string;
    } | null;
  });

export const updateAppSettings = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        include_pillar_scorecards: z.boolean().optional(),
        slide_timer_enabled: z.boolean().optional(),
        slide_timer_style: z.enum(["timer", "light"]).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    assertAdminContext(context);
    // An update on a missing record would silently do nothing.
    await ensureAppState(context.db);
    const { error } = await context.db.from("app_state").update(data).eq("id", true);
    if (error) failSafely("appState", error);
    return { ok: true };
  });

// ---- initiatives / pillar info (read) ---------------------------------------

export const listInitiativeRows = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.db
      .from("initiatives")
      .select("*")
      .order("sort_order", { ascending: true });
    if (error) failSafely("initiatives", error);
    // Sent as a JSON string: rows carry free-form jsonb columns.
    return JSON.stringify(data ?? []);
  });

export const listPillarInfoRows = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.db
      .from("pillar_info")
      .select("category, goal_statement, kpis");
    if (error) failSafely("pillarInfo", error);
    return (data ?? []) as { category: string; goal_statement: string; kpis: string }[];
  });

// ---- KPI images -------------------------------------------------------------

const kpiRowSchema = z.object({
  initiative_slug: z.string().min(1).max(200),
  kpi_id: z.string().min(1).max(200),
  original_url: z.string().min(1).max(2000),
  stylized_url: z.string().max(2000).nullable(),
  selected: z.enum(["original", "stylized"]),
});
export type KpiImageRowData = z.infer<typeof kpiRowSchema>;

const KPI_COLS = "initiative_slug, kpi_id, original_url, stylized_url, selected";

export const getKpiImageRow = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .inputValidator((input: unknown) =>
    z.object({ slug: z.string().min(1), kpiId: z.string().min(1) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.db
      .from("initiative_kpi_images")
      .select(KPI_COLS)
      .eq("initiative_slug", data.slug)
      .eq("kpi_id", data.kpiId)
      .maybeSingle();
    if (error) failSafely("kpiImages", error);
    return (row ?? null) as KpiImageRowData | null;
  });

export const listKpiImageRows = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.db.from("initiative_kpi_images").select(KPI_COLS);
    if (error) failSafely("kpiImages", error);
    return (data ?? []) as KpiImageRowData[];
  });

export const upsertKpiImageRow = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((input: unknown) => kpiRowSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.db
      .from("initiative_kpi_images")
      .upsert(data, { onConflict: "initiative_slug,kpi_id" })
      .select(KPI_COLS)
      .maybeSingle();
    if (error) failSafely("kpiImages", error);
    return row as KpiImageRowData;
  });

export const deleteKpiImageRow = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((input: unknown) =>
    z.object({ slug: z.string().min(1), kpiId: z.string().min(1) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.db
      .from("initiative_kpi_images")
      .delete()
      .eq("initiative_slug", data.slug)
      .eq("kpi_id", data.kpiId);
    if (error) failSafely("kpiImages", error);
    return { ok: true };
  });

/** Chart file paths referenced by any locked quarter (must never be deleted). */
export const listLockedKpiPaths = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.db
      .from("quarter_locks")
      .select("kpiImages:snapshot->kpiImages");
    if (error) failSafely("kpiImages", error);
    return [...referencedPaths(((data ?? []) as { kpiImages: unknown }[]).map((r) => r.kpiImages))];
  });
