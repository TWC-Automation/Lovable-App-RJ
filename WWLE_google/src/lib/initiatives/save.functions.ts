import { createServerFn } from "@tanstack/react-start";
import { requireAuth } from "@/integrations/firebase/auth-middleware";
import { initiativeUpdateSchema } from "./schema";

/** Generic message: never surface raw database errors to the browser. */
const SAVE_FAILED = "Could not save this initiative. Please try again.";
const CONFLICT =
  "This initiative was changed by someone else. Reload the page to see the latest version before saving.";
const SUBGROUP_FORBIDDEN = "Only site admins can change the subgroup.";

export const saveInitiative = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((input: unknown) => initiativeUpdateSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { db, claims, userId } = context;
    const { slug, expectedUpdatedAt, ...content } = data;

    // The subgroup drives grouping and derived codes, so only admins may move an initiative.
    const { data: existing, error: existingError } = await db
      .from("initiatives")
      .select("subgroup")
      .eq("slug", slug)
      .maybeSingle();
    if (existingError) {
      console.error("[saveInitiative]", existingError);
      throw new Error(SAVE_FAILED);
    }
    if (!existing) {
      throw new Error(SAVE_FAILED);
    }
    if (existing.subgroup !== content.subgroup) {
      const { data: adminRole, error: roleError } = await db
        .from("user_roles")
        .select("role")
        .eq("user_id", userId)
        .eq("role", "admin")
        .maybeSingle();
      if (roleError) {
        console.error("[saveInitiative]", roleError);
        throw new Error(SAVE_FAILED);
      }
      if (!adminRole) throw new Error(SUBGROUP_FORBIDDEN);
    }

    const images = content.kpiImages ?? [];
    if (images.some((image) => image.row && !content.kpis.some((kpi) => kpi.id === image.kpiId))) {
      throw new Error("The chart must belong to a KPI on this initiative.");
    }
    let saved;
    try {
      saved = await db.saveInitiative(
        slug,
        expectedUpdatedAt,
        {
          subgroup: content.subgroup,
          title: content.title,
          leader: content.leader,
          overall_status: content.overallStatus,
          background: content.background,
          goal: content.goal,
          current_results: content.currentResults,
          methods: content.methods,
          next_actions: content.nextActions,
          kpis: content.kpis,
          updated_by: (claims.email as string | undefined) || userId,
        },
        images,
      );
    } catch (error) {
      console.error("[saveInitiative]", error);
      throw new Error(SAVE_FAILED);
    }
    if (!saved) throw new Error(CONFLICT);
    return {
      slug: String(saved.slug),
      updatedAt: String(saved.updated_at),
      updatedBy: String(saved.updated_by),
    };
  });
