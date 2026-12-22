import type { KpiImageChange } from "./schema";
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { useServerFn } from "@tanstack/react-start";
import { listInitiativeRows } from "@/lib/data.functions";
import { assignCodes, type Initiative, type InitiativeContent } from "./model";
import { saveInitiative } from "./save.functions";
import type { Database } from "@/integrations/firebase/types";
import type { Status } from "@/components/status/StatusIcon";

type Row = Database["public"]["Tables"]["initiatives"]["Row"];

export const INITIATIVES_QUERY_KEY = ["initiatives"] as const;

function mapRow(row: Row): InitiativeContent {
  return {
    id: row.id,
    slug: row.slug,
    category: row.category,
    subgroup: row.subgroup,
    title: row.title,
    leader: row.leader,
    overallStatus: row.overall_status as Status,
    background: row.background,
    goal: row.goal,
    currentResults: row.current_results,
    methods: (row.methods ?? []) as unknown as InitiativeContent["methods"],
    nextActions: (row.next_actions ?? []) as unknown as InitiativeContent["nextActions"],
    kpis: (row.kpis ?? []) as unknown as InitiativeContent["kpis"],
    updatedAt: row.updated_at.slice(0, 10),
    updatedBy: row.updated_by,
    updatedAtRaw: row.updated_at,
  };
}

/**
 * Last successfully loaded list. Used only by non-React callers (PDF export,
 * quarter snapshot) that need a synchronous read of what the user is seeing.
 */
let snapshot: Initiative[] = [];

export async function fetchInitiatives(): Promise<Initiative[]> {
  const data = JSON.parse(await listInitiativeRows()) as Row[];
  snapshot = assignCodes((data ?? []).map(mapRow));
  return snapshot;
}

export function initiativesQueryOptions() {
  return queryOptions({
    queryKey: INITIATIVES_QUERY_KEY,
    queryFn: fetchInitiatives,
    staleTime: 30_000,
  });
}

/** Synchronous view of the most recent load. Prefer `useInitiatives()` in React. */
export function getAll(): Initiative[] {
  return snapshot;
}

export function useInitiatives(): Initiative[] {
  const { data } = useQuery(initiativesQueryOptions());
  return data ?? [];
}

export function useInitiativesQuery() {
  return useQuery(initiativesQueryOptions());
}

export function useInitiative(slug: string): Initiative | undefined {
  return useInitiatives().find((i) => i.slug === slug);
}

export function useSaveInitiative() {
  const save = useServerFn(saveInitiative);
  const qc = useQueryClient();
  return useCallback(
    async (initiative: Initiative, kpiImages?: KpiImageChange[]) => {
      await save({
        data: {
          slug: initiative.slug,
          expectedUpdatedAt: initiative.updatedAtRaw,
          subgroup: initiative.subgroup,
          title: initiative.title,
          leader: initiative.leader,
          overallStatus: initiative.overallStatus,
          background: initiative.background,
          goal: initiative.goal,
          currentResults: initiative.currentResults,
          methods: initiative.methods,
          nextActions: initiative.nextActions,
          kpis: initiative.kpis,
          kpiImages,
          updatedBy: initiative.updatedBy,
        },
      });
      await qc.invalidateQueries({ queryKey: INITIATIVES_QUERY_KEY });
    },
    [save, qc],
  );
}
