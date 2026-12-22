import { queryOptions, useQuery } from "@tanstack/react-query";
import { idToken } from "@/integrations/firebase/client";
import type { Initiative } from "@/lib/initiatives/model";
import type { PillarSummary } from "@/lib/pillar-summary-prompt";
import { buildPillarSource, pillarSourceFingerprint, type PillarSource } from "@/lib/pillarSummary";

export const PILLAR_SUMMARY_QUERY_KEY = "pillar-summary";

async function requestPillarSummary(source: PillarSource): Promise<PillarSummary> {
  const token = await idToken();
  if (!token) throw new Error("Not authenticated");

  const res = await fetch("/api/pillar-summary", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(source),
  });
  if (!res.ok) throw new Error(await res.text().catch(() => "Summary unavailable"));
  return (await res.json()) as PillarSummary;
}

export function pillarSummaryQueryOptions(
  pillar: string,
  quarter: string,
  initiatives: readonly Initiative[],
) {
  const source = buildPillarSource(pillar, quarter, initiatives);
  return queryOptions({
    queryKey: [PILLAR_SUMMARY_QUERY_KEY, pillarSourceFingerprint(source)],
    queryFn: () => requestPillarSummary(source),
    enabled: initiatives.length > 0,
    staleTime: Infinity,
    gcTime: 30 * 60_000,
    retry: false,
  });
}

export type PillarSummaryState = "idle" | "loading" | "ready" | "error";

export function usePillarSummary(
  pillar: string,
  quarter: string,
  initiatives: readonly Initiative[],
): { summary: PillarSummary | null; state: PillarSummaryState } {
  const { data, isPending, isError } = useQuery(
    pillarSummaryQueryOptions(pillar, quarter, initiatives),
  );
  if (initiatives.length === 0) return { summary: null, state: "idle" };
  if (isError) return { summary: null, state: "error" };
  if (data) return { summary: data, state: "ready" };
  return { summary: null, state: isPending ? "loading" : "idle" };
}

/** Non-React path (PDF export). Resolves to null instead of throwing. */
export async function fetchPillarSummarySafe(
  pillar: string,
  quarter: string,
  initiatives: readonly Initiative[],
): Promise<PillarSummary | null> {
  try {
    return await requestPillarSummary(buildPillarSource(pillar, quarter, initiatives));
  } catch {
    return null;
  }
}
