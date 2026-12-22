import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireAuth } from "@/integrations/firebase/auth-middleware";

const SAVE_FAILED = "Could not save the pillar goal statement. Please try again.";
const FORBIDDEN = "Only site admins can change pillar goal statements and KPIs.";

export const pillarInfoSaveSchema = z.object({
  entries: z
    .array(
      z.object({
        category: z.enum(["safety", "people", "customers", "improvement", "philanthropy"]),
        goalStatement: z.string().trim().max(4000).default(""),
        kpis: z.string().trim().max(4000).default(""),
      }),
    )
    .min(1)
    .max(5),
  updatedBy: z.string().trim().max(200).default(""),
});

/** Upserts the pillar-level goal statement and KPI list. Admin-only. */
export const savePillarInfo = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((input: unknown) => pillarInfoSaveSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { db, claims, userId } = context;

    const { data: adminRole, error: roleError } = await db
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "admin")
      .maybeSingle();
    if (roleError) {
      console.error("[savePillarInfo]", roleError);
      throw new Error(SAVE_FAILED);
    }
    if (!adminRole) throw new Error(FORBIDDEN);

    const updatedBy = data.updatedBy || (claims.email as string | undefined) || "unknown";
    const rows = data.entries.map((e) => ({
      category: e.category,
      goal_statement: e.goalStatement,
      kpis: e.kpis,
      updated_by: updatedBy,
    }));

    const { error } = await db.from("pillar_info").upsert(rows, { onConflict: "category" });
    if (error) {
      console.error("[savePillarInfo]", error);
      throw new Error(SAVE_FAILED);
    }
    return { saved: rows.length };
  });
