/**
 * One-time setup: create the starting quarter in this app's RTDB namespace (/wwle).
 * There are no per-user accounts any more: admins sign in with the admin password
 * from Secret Manager (WWLE_Admin_Password), so this only seeds app state.
 *
 * Run with Application Default Credentials for the Dev project:
 *   gcloud auth application-default login
 *   GOOGLE_CLOUD_PROJECT=automation-dev-596d2 \
 *     npx tsx scripts/bootstrap-admin.ts --quarter 4 --year 2026
 *
 * Needs FIREBASE_DATABASE_URL / FIREBASE_STORAGE_BUCKET as env vars or Secret Manager
 * secrets. Safe to re-run: existing app state is kept.
 */
import process from "node:process";
import { parseArgs } from "node:util";
import { adminDb } from "../src/integrations/firebase/admin.server";

const { values } = parseArgs({
  options: { quarter: { type: "string" }, year: { type: "string" } },
});

async function main() {
  const db = adminDb();
  const { data: state } = await db.from("app_state").select("*").eq("id", true).maybeSingle();
  if (state) {
    console.log(`App state already set: Q${state.current_quarter} ${state.current_year}`);
    return;
  }
  const now = new Date();
  const quarter = Number(values.quarter ?? Math.floor(now.getMonth() / 3) + 1);
  const year = Number(values.year ?? now.getFullYear());
  if (!(quarter >= 1 && quarter <= 4) || !Number.isInteger(year))
    throw new Error("Bad --quarter/--year");
  const { error } = await db
    .from("app_state")
    .insert({ current_quarter: quarter, current_year: year });
  if (error) throw new Error(error.message);
  console.log(`App state created: Q${quarter} ${year}`);
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  },
);
