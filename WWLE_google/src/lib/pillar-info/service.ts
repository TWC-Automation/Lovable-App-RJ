import { queryOptions, useQuery } from "@tanstack/react-query";
import { listPillarInfoRows } from "@/lib/data.functions";

/** Pillar-level goal statement and KPI list, shared by every initiative in the pillar. */
export interface PillarInfo {
  category: string;
  goalStatement: string;
  kpis: string;
}

export const PILLAR_INFO_QUERY_KEY = ["pillar-info"] as const;

export async function fetchPillarInfo(): Promise<PillarInfo[]> {
  const data = await listPillarInfoRows();
  return (data ?? []).map((row) => ({
    category: row.category,
    goalStatement: row.goal_statement,
    kpis: row.kpis,
  }));
}

export function pillarInfoQueryOptions() {
  return queryOptions({
    queryKey: PILLAR_INFO_QUERY_KEY,
    queryFn: fetchPillarInfo,
    staleTime: 60_000,
  });
}

export function usePillarInfo(): PillarInfo[] {
  const { data } = useQuery(pillarInfoQueryOptions());
  return data ?? [];
}

export function pillarInfoMap(list: PillarInfo[]): Map<string, PillarInfo> {
  return new Map(list.map((p) => [p.category, p]));
}
