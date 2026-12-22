/**
 * Import table data exported from the old Lovable/Supabase app (one CSV per
 * table, header row included) into RTDB.
 *
 *   GOOGLE_CLOUD_PROJECT=automation-dev npx tsx scripts/import-csv.ts ./export
 *
 * Expected file names (any subset):
 *   app_state.csv initiatives.csv initiative_kpi_images.csv pillar_info.csv
 *   quarter_locks.csv quarter_drafts.csv initiative_drafts.csv
 *   draft_year_publishes.csv published_template_snapshots.csv
 *
 * user_roles is skipped on purpose: accounts are new in Firebase Auth, so
 * recreate people from Site Admin > Users.
 * Each imported table is REPLACED (existing docs in it are deleted first).
 * Add --dry-run to parse and report without writing.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { parse } from "csv-parse/sync";
import { TABLES } from "../src/integrations/firebase/db";

const NUMBER_COLS = new Set([
  "current_quarter",
  "current_year",
  "sort_order",
  "quarter",
  "year",
  "target_year",
]);
const BOOL_COLS = new Set(["include_pillar_scorecards", "slide_timer_enabled"]);
const ARRAY_COLS = new Set(["source_paths"]);
const TIMESTAMP_COLS = new Set([
  "created_at",
  "updated_at",
  "locked_at",
  "published_at",
  "first_published_at",
]);
/** Columns that are NOT NULL text in the original schema: keep "" instead of null. */
const TEXT_NOT_NULL = new Set([
  "slug",
  "title",
  "category",
  "subgroup",
  "leader",
  "overall_status",
  "background",
  "goal",
  "current_results",
  "updated_by",
  "initiative_slug",
  "kpi_id",
  "original_url",
  "selected",
  "goal_statement",
  "kpis",
  "kind",
  "label",
  "slide_timer_style",
]);

const ORDER = [
  "app_state",
  "pillar_info",
  "initiatives",
  "initiative_kpi_images",
  "quarter_locks",
  "quarter_drafts",
  "initiative_drafts",
  "draft_year_publishes",
  "published_template_snapshots",
];

function parseBool(v: string) {
  return ["t", "true", "1", "yes"].includes(v.trim().toLowerCase());
}

/** Postgres text[] in CSV: {a,b,"c d"} or JSON ["a","b"]. */
function parseArray(v: string): string[] {
  const t = v.trim();
  if (!t) return [];
  if (t.startsWith("[")) return JSON.parse(t);
  if (!t.startsWith("{")) return [t];
  const inner = t.slice(1, -1);
  if (!inner) return [];
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < inner.length; i++) {
    const c = inner[i];
    if (c === '"') quoted = !quoted;
    else if (c === "\\" && quoted) cur += inner[++i];
    else if (c === "," && !quoted) {
      out.push(cur);
      cur = "";
    } else cur += c;
  }
  out.push(cur);
  return out;
}

function toIso(v: string): string {
  const d = new Date(
    v
      .trim()
      .replace(" ", "T")
      .replace(/([+-]\d\d)$/, "$1:00"),
  );
  return Number.isNaN(d.getTime()) ? v : d.toISOString();
}

export function convertRow(table: string, raw: Record<string, string>): Record<string, unknown> {
  const json = new Set(TABLES[table].json);
  const row: Record<string, unknown> = {};
  for (const [col, value] of Object.entries(raw)) {
    if (table === "app_state" && col === "id") {
      row.id = true;
      continue;
    }
    if (value === "" || value === undefined) {
      row[col] = TEXT_NOT_NULL.has(col) ? "" : ARRAY_COLS.has(col) ? [] : null;
      continue;
    }
    if (NUMBER_COLS.has(col)) row[col] = Number(value);
    else if (BOOL_COLS.has(col)) row[col] = parseBool(value);
    else if (ARRAY_COLS.has(col)) row[col] = parseArray(value);
    else if (json.has(col)) row[col] = JSON.parse(value);
    else if (TIMESTAMP_COLS.has(col)) row[col] = toIso(value);
    else row[col] = value;
  }
  return row;
}

async function main() {
  const dir = process.argv[2];
  const dryRun = process.argv.includes("--dry-run");
  if (!dir) throw new Error("usage: tsx scripts/import-csv.ts <folder> [--dry-run]");

  const { adminDb } = await import("../src/integrations/firebase/admin.server");
  const db = adminDb();

  for (const table of ORDER) {
    const file = join(dir, `${table}.csv`);
    if (!existsSync(file)) {
      console.log(`skip  ${table} (no ${table}.csv)`);
      continue;
    }
    const records = parse(readFileSync(file), {
      columns: true,
      skip_empty_lines: true,
      bom: true,
    }) as Record<string, string>[];
    const rows = records.map((r) => convertRow(table, r));
    console.log(`${dryRun ? "parse" : "load "} ${table}: ${rows.length} rows`);
    if (dryRun) continue;

    const keyCol = TABLES[table].keyCols[0];
    const del = await db.from(table).delete().neq(keyCol, "__none__");
    if (del.error) throw new Error(`${table}: ${del.error.message}`);
    for (let i = 0; i < rows.length; i += 100) {
      const { error } = await db.from(table).insert(rows.slice(i, i + 100));
      if (error) throw new Error(`${table}: ${error.message}`);
    }
  }
  console.log("Done.");
}

if (process.argv[1]?.endsWith("import-csv.ts")) {
  main().then(
    () => process.exit(0),
    (e) => {
      console.error(e instanceof Error ? e.message : e);
      process.exit(1);
    },
  );
}
