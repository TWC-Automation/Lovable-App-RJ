import type { Db } from "@/integrations/firebase/db";
import { failSafely } from "@/lib/serverErrors";

export type CurrentQuarter = {
  current_quarter: number;
  current_year: number;
};

async function readState(db: Db): Promise<CurrentQuarter | null> {
  const { data, error } = await db
    .from("app_state")
    .select("current_quarter, current_year")
    .eq("id", true)
    .maybeSingle();
  if (error) failSafely("appState", error);
  return (data ?? null) as CurrentQuarter | null;
}

/**
 * Returns the current quarter, creating the app-state record on first use.
 *
 * The record is normally created by the one-time seed script. When it is
 * missing, the UI already falls back to Q1 of the current year, so this creates
 * exactly that. It never overwrites an existing record.
 */
export async function ensureAppState(db: Db): Promise<CurrentQuarter> {
  const existing = await readState(db);
  if (existing) return existing;

  const created: CurrentQuarter = { current_quarter: 1, current_year: new Date().getFullYear() };
  const { error } = await db.from("app_state").insert(created);
  if (error) {
    // Another request may have created it a moment ago: use theirs.
    const raced = await readState(db);
    if (raced) return raced;
    failSafely("appState", error);
  }
  return created;
}
