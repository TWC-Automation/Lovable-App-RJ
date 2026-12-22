import { createServerFn } from "@tanstack/react-start";
import { requireAuth } from "@/integrations/firebase/auth-middleware";
import { failSafely } from "@/lib/serverErrors";
import type { IntakeDraft } from "@/lib/initiativeIntake";
import { INTAKE_FOLDER, objectPath } from "@/lib/storagePaths";

const BUCKET = INTAKE_FOLDER;

export interface PublishedSnapshotDraft {
  draft: IntakeDraft;
  sourcePaths: string[];
}

export interface PublishedExportBundle {
  targetYear: number;
  publishedAt: string;
  drafts: PublishedSnapshotDraft[];
  /** Storage path -> short-lived signed URL (null when the file is gone). */
  signedUrls: Record<string, string | null>;
}

/**
 * Latest Builder publish, readable by every member. The auth middleware
 * confirms membership before the private intake pictures are handed out.
 */
export const getPublishedExportBundle = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }): Promise<PublishedExportBundle | null> => {
    const { data, error } = await context.db
      .from("published_template_snapshots")
      .select("target_year, published_at, drafts")
      .order("target_year", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) failSafely("publishedExport", error);
    if (!data) return null;

    const drafts = (data.drafts ?? []) as unknown as PublishedSnapshotDraft[];
    const paths = new Set<string>();
    for (const d of drafts) {
      d.sourcePaths.forEach((p) => paths.add(p));
      if (d.draft.pillarKpiSnip?.sourcePath) paths.add(d.draft.pillarKpiSnip.sourcePath);
    }

    const signedUrls: Record<string, string | null> = {};
    if (paths.size > 0) {
      // Hand out URLs for exactly the published files, via the /api/files proxy.
      // The caller's own session token rides in ?t= so <img>/fetch can use them.
      const { adminBucket, bucketPath } = await import("@/integrations/firebase/admin.server");
      const { getRequest } = await import("@tanstack/react-start/server");
      const { tokenFromRequest } = await import("@/integrations/firebase/auth.server");
      const token = tokenFromRequest(getRequest());
      const bucket = await adminBucket();
      await Promise.all(
        [...paths].map(async (p) => {
          try {
            const [exists] = await bucket.file(bucketPath(objectPath(BUCKET, p))).exists();
            signedUrls[p] = exists
              ? `/api/files/${objectPath(BUCKET, p)
                  .split("/")
                  .map(encodeURIComponent)
                  .join("/")}?t=${encodeURIComponent(token)}`
              : null;
          } catch {
            signedUrls[p] = null;
          }
        }),
      );
    }

    return {
      targetYear: data.target_year,
      publishedAt: data.published_at,
      drafts,
      signedUrls,
    };
  });

/** Paths frozen in any published copy; the Builder must never delete them. */
export const listPublishedSourcePaths = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }): Promise<string[]> => {
    const { data, error } = await context.db
      .from("published_template_snapshots")
      .select("source_paths");
    if (error) failSafely("publishedExport", error);
    return [...new Set((data ?? []).flatMap((r) => r.source_paths ?? []))];
  });
