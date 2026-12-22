import { createServerFn } from "@tanstack/react-start";
import { requireAuth } from "@/integrations/firebase/auth-middleware";
import { failSafely } from "@/lib/serverErrors";
import type { Json } from "@/integrations/firebase/types";
import { z } from "zod";

export interface ArchivedQuarterListItem {
  id: string;
  quarter: number;
  year: number;
  lockedAt: string;
  hasSnapshot: boolean;
}

export const listArchivedQuarters = createServerFn({ method: "GET" })
  .middleware([requireAuth])
  .handler(async ({ context }): Promise<ArchivedQuarterListItem[]> => {
    const { data, error } = await context.db
      .from("quarter_locks")
      .select("id, quarter, year, locked_at, snapshot")
      .order("year", { ascending: false })
      .order("quarter", { ascending: false });
    if (error) failSafely("archive", error);
    return (data ?? []).map((r) => ({
      id: r.id,
      quarter: r.quarter,
      year: r.year,
      lockedAt: r.locked_at,
      hasSnapshot: r.snapshot != null,
    }));
  });

export const getArchivedQuarter = createServerFn({ method: "POST" })
  .middleware([requireAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: row, error } = await context.db
      .from("quarter_locks")
      .select("id, quarter, year, locked_at, snapshot")
      .eq("id", data.id)
      .maybeSingle();
    if (error) failSafely("archive", error);
    if (!row) throw new Error("Archived quarter not found.");
    return {
      id: row.id,
      quarter: row.quarter,
      year: row.year,
      lockedAt: row.locked_at,
      snapshot: (row.snapshot ?? null) as Json | null,
    };
  });
