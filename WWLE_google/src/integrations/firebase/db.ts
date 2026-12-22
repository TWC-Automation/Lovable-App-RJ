// Small Postgres-table emulation over Firestore.
//
// The app was written against supabase-js (`db.from("t").select().eq()...`).
// This keeps that call style for the server code so the business logic
// (quarter lock, revert, draft publish...) did not have to be rewritten,
// while the data lives in Firestore: one collection per table, one doc per row,
// doc id = the table's natural/primary key, so uniqueness holds.
//
// Server-only. Authorization is enforced in the server functions (see
// auth-middleware.ts and the per-function admin checks); this layer has full access.
//
// Supported: select (incl. `alias:col->key`), insert, update, upsert, delete,
// eq / neq / in, order, limit, maybeSingle / single, `.select()` after writes.

import { DuplicateKeyError, type Data, type DocStore, type StoreTx } from "./store";

// ---------------------------------------------------------------------------
// Table definitions (mirrors the original Postgres schema)
// ---------------------------------------------------------------------------

interface TableDef {
  /** Firestore doc id for a row. */
  key: (row: Data) => string;
  /** Columns that form the key (used to detect key changes / onConflict). */
  keyCols: string[];
  /** jsonb columns: stored as JSON strings (Firestore cannot store nested arrays). */
  json: string[];
  /** Applied on insert when the column is missing. */
  defaults: () => Data;
  /** BEFORE UPDATE trigger: stamp updated_at. */
  touch: boolean;
}

const now = () => new Date().toISOString();
const uuid = () => crypto.randomUUID();
const enc = (v: unknown) => encodeURIComponent(String(v));

export const TABLES: Record<string, TableDef> = {
  app_state: {
    key: () => "singleton",
    keyCols: ["id"],
    json: [],
    defaults: () => ({
      id: true,
      include_pillar_scorecards: true,
      slide_timer_enabled: false,
      slide_timer_style: "timer",
      updated_at: now(),
    }),
    touch: true,
  },
  user_roles: {
    key: (r) => `${enc(r.user_id)}__${enc(r.role)}`,
    keyCols: ["user_id", "role"],
    json: [],
    defaults: () => ({ id: uuid(), created_at: now() }),
    touch: false,
  },
  initiatives: {
    key: (r) => enc(r.slug),
    keyCols: ["slug"],
    json: ["methods", "next_actions", "kpis"],
    defaults: () => ({
      id: uuid(),
      subgroup: "",
      sort_order: 0,
      leader: "",
      overall_status: "on_track",
      background: "",
      goal: "",
      current_results: "",
      methods: [],
      next_actions: [],
      kpis: [],
      updated_by: "",
      created_at: now(),
      updated_at: now(),
    }),
    touch: true,
  },
  initiative_kpi_images: {
    key: (r) => `${enc(r.initiative_slug)}__${enc(r.kpi_id)}`,
    keyCols: ["initiative_slug", "kpi_id"],
    json: [],
    defaults: () => ({
      stylized_url: null,
      selected: "original",
      created_at: now(),
      updated_at: now(),
    }),
    touch: true,
  },
  pillar_info: {
    key: (r) => enc(r.category),
    keyCols: ["category"],
    json: [],
    defaults: () => ({
      id: uuid(),
      goal_statement: "",
      kpis: "",
      updated_by: "",
      created_at: now(),
      updated_at: now(),
    }),
    touch: true,
  },
  quarter_locks: {
    key: (r) => `${r.year}-Q${r.quarter}`, // unique (quarter, year)
    keyCols: ["quarter", "year"],
    json: ["snapshot"],
    defaults: () => ({ id: uuid(), snapshot: null, locked_by: null, locked_at: now() }),
    touch: false,
  },
  quarter_drafts: {
    key: (r) => String(r.id),
    keyCols: ["id"],
    json: ["snapshot"],
    defaults: () => ({
      id: uuid(),
      kind: "pre_revert",
      label: "",
      created_by: null,
      created_at: now(),
      updated_at: now(),
    }),
    touch: true,
  },
  initiative_drafts: {
    key: (r) => String(r.id),
    keyCols: ["id"],
    json: ["payload"],
    defaults: () => ({
      id: uuid(),
      source_paths: [],
      published_slug: null,
      published_at: null,
      created_by: null,
      updated_by: null,
      created_at: now(),
      updated_at: now(),
    }),
    touch: true,
  },
  draft_year_publishes: {
    key: (r) => String(r.target_year),
    keyCols: ["target_year"],
    json: [],
    defaults: () => ({
      first_published_at: now(),
      archive_lock_id: null,
      published_by: null,
      created_at: now(),
      updated_at: now(),
    }),
    touch: true,
  },
  published_template_snapshots: {
    key: (r) => String(r.target_year),
    keyCols: ["target_year"],
    json: ["drafts"],
    defaults: () => ({ published_at: now(), published_by: null, drafts: [], source_paths: [] }),
    touch: false,
  },
};

// ---------------------------------------------------------------------------
// Encoding: jsonb columns -> JSON strings; very large values -> Cloud Storage
// ---------------------------------------------------------------------------

/** Keep inline values small; larger JSON spills to Cloud Storage (RTDB nodes cap at 16 MB). */
const INLINE_LIMIT = 700_000;
const BLOB_PREFIX = "__blob__:";

async function encodeRow(store: DocStore, table: string, id: string, row: Data): Promise<Data> {
  const def = TABLES[table];
  const out: Data = {};
  for (const [k, v] of Object.entries(row)) {
    if (v === undefined) continue;
    if (def.json.includes(k)) {
      if (v === null) {
        out[k] = null;
        continue;
      }
      const text = JSON.stringify(v);
      if (text.length > INLINE_LIMIT) {
        const path = `_db/${table}/${id}/${k}-${Date.now()}.json`;
        await store.putBlob(path, text);
        out[k] = BLOB_PREFIX + path;
      } else {
        out[k] = text;
      }
    } else {
      out[k] = v;
    }
  }
  return out;
}

async function decodeRow(store: DocStore, table: string, data: Data): Promise<Data> {
  const def = TABLES[table];
  const out: Data = { ...data };
  for (const k of def.json) {
    const v = out[k];
    if (typeof v !== "string") continue;
    const text = v.startsWith(BLOB_PREFIX) ? await store.getBlob(v.slice(BLOB_PREFIX.length)) : v;
    out[k] = JSON.parse(text);
  }
  return out;
}

function blobPaths(table: string, data: Data): string[] {
  return TABLES[table].json
    .map((k) => data[k])
    .filter((v): v is string => typeof v === "string" && v.startsWith(BLOB_PREFIX))
    .map((v) => v.slice(BLOB_PREFIX.length));
}

// ---------------------------------------------------------------------------
// Query builder
// ---------------------------------------------------------------------------

export interface DbError {
  message: string;
  code?: string;
}
/** A row as returned to callers (loosely typed, like the untyped supabase-js client). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Row = Record<string, any>;

export interface DbResult<T = Row[]> {
  data: T;
  error: DbError | null;
}

type Filter = (row: Data) => boolean;
type Op =
  | { kind: "select" }
  | { kind: "insert"; rows: Data[] }
  | { kind: "update"; patch: Data }
  | { kind: "upsert"; rows: Data[] }
  | { kind: "delete" };

interface Projection {
  out: string;
  col: string;
  path?: string;
}

function parseColumns(cols: string | undefined): Projection[] | null {
  if (!cols || cols.trim() === "*") return null;
  return cols
    .split(",")
    .map((c) => c.trim())
    .filter(Boolean)
    .map((c) => {
      const [alias, expr] = c.includes(":") ? c.split(":") : [undefined, c];
      const [col, path] = expr.split("->").map((s) => s.trim());
      return { out: (alias ?? (path ? path : col)).trim(), col, path };
    });
}

function project(row: Data, proj: Projection[] | null): Data {
  if (!proj) return row;
  const out: Data = {};
  for (const p of proj) {
    const v = row[p.col];
    out[p.out] = p.path
      ? v && typeof v === "object"
        ? ((v as Data)[p.path] ?? null)
        : null
      : (v ?? null);
  }
  return out;
}

function same(a: unknown, b: unknown) {
  if (a === b) return true;
  if (a == null || b == null) return false;
  return String(a) === String(b);
}

function compare(a: unknown, b: unknown): number {
  if (a == null && b == null) return 0;
  if (a == null) return 1; // nulls last (Postgres ASC default)
  if (b == null) return -1;
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0;
}

function toError(e: unknown): DbError {
  if (e instanceof DuplicateKeyError) return { message: e.message, code: "23505" };
  const err = e as { message?: string; code?: unknown };
  // Firestore ALREADY_EXISTS (gRPC 6) from create() inside a transaction.
  if (err?.code === 6 || err?.code === "already-exists")
    return {
      message: `duplicate key value violates unique constraint: ${err.message}`,
      code: "23505",
    };
  return { message: err?.message ?? String(e) };
}

export class QueryBuilder<T = Row[]> implements PromiseLike<DbResult<T>> {
  private filters: Filter[] = [];
  private orders: { col: string; asc: boolean }[] = [];
  private max: number | undefined;
  private projection: Projection[] | null = null;
  private returning = false;
  private single: "maybe" | "one" | null = null;
  private op: Op = { kind: "select" };
  private conflictCols: string[] | null = null;

  constructor(
    private store: DocStore,
    private table: string,
  ) {
    if (!TABLES[table]) throw new Error(`Unknown table: ${table}`);
  }

  // ---- operations
  select(cols?: string): QueryBuilder<T> {
    if (this.op.kind === "select") this.projection = parseColumns(cols);
    else {
      this.returning = true;
      this.projection = parseColumns(cols);
    }
    return this;
  }
  insert(rows: Data | Data[]): QueryBuilder<T> {
    this.op = { kind: "insert", rows: Array.isArray(rows) ? rows : [rows] };
    return this;
  }
  update(patch: Data): QueryBuilder<T> {
    this.op = { kind: "update", patch };
    return this;
  }
  upsert(rows: Data | Data[], opts?: { onConflict?: string }): QueryBuilder<T> {
    this.op = { kind: "upsert", rows: Array.isArray(rows) ? rows : [rows] };
    this.conflictCols = opts?.onConflict ? opts.onConflict.split(",").map((s) => s.trim()) : null;
    return this;
  }
  delete(): QueryBuilder<T> {
    this.op = { kind: "delete" };
    return this;
  }

  // ---- filters / modifiers
  eq(col: string, value: unknown) {
    this.filters.push((r) => same(r[col], value));
    return this;
  }
  neq(col: string, value: unknown) {
    this.filters.push((r) => !same(r[col], value) && r[col] != null);
    return this;
  }
  in(col: string, values: readonly unknown[]) {
    this.filters.push((r) => values.some((v) => same(r[col], v)));
    return this;
  }
  order(col: string, opts?: { ascending?: boolean }) {
    this.orders.push({ col, asc: opts?.ascending !== false });
    return this;
  }
  limit(n: number) {
    this.max = n;
    return this;
  }
  maybeSingle(): QueryBuilder<Row | null> {
    this.single = "maybe";
    return this as unknown as QueryBuilder<Row | null>;
  }
  singleRow(): QueryBuilder<Row> {
    this.single = "one";
    return this as unknown as QueryBuilder<Row>;
  }

  then<R1 = DbResult<T>, R2 = never>(
    onfulfilled?: ((value: DbResult<T>) => R1 | PromiseLike<R1>) | null,
    onrejected?: ((reason: unknown) => R2 | PromiseLike<R2>) | null,
  ): Promise<R1 | R2> {
    return this.execute().then(onfulfilled, onrejected);
  }

  // ---- execution
  private async execute(): Promise<DbResult<T>> {
    try {
      const rows = await this.run();
      return this.shape(rows);
    } catch (e) {
      return { data: null as T, error: toError(e) };
    }
  }

  private shape(rows: Data[] | null): DbResult<T> {
    if (rows === null) return { data: null as T, error: null };
    let out = rows;
    for (const o of [...this.orders].reverse()) {
      out = [...out].sort((a, b) => (o.asc ? 1 : -1) * compare(a[o.col], b[o.col]));
    }
    if (this.max !== undefined) out = out.slice(0, this.max);
    const projected = out.map((r) => project(r, this.projection));
    if (this.single) {
      if (projected.length > 1)
        return {
          data: null as T,
          error: {
            message: "JSON object requested, multiple (or no) rows returned",
            code: "PGRST116",
          },
        };
      if (this.single === "one" && projected.length === 0)
        return { data: null as T, error: { message: "No rows returned", code: "PGRST116" } };
      return { data: (projected[0] ?? null) as T, error: null };
    }
    return { data: projected as T, error: null };
  }

  private matches(row: Data) {
    return this.filters.every((f) => f(row));
  }

  /** Columns to fetch from Firestore for a plain read (projection pushdown). */
  private readFields(): string[] | undefined {
    if (!this.projection || this.filters.length > 0 || this.orders.length > 0) return undefined;
    return [...new Set(this.projection.map((p) => p.col))];
  }

  private async decodeAll(docs: { id: string; data: Data }[]) {
    return Promise.all(
      docs.map(async (d) => ({
        id: d.id,
        raw: d.data,
        row: await decodeRow(this.store, this.table, d.data),
      })),
    );
  }

  private async run(): Promise<Data[] | null> {
    const def = TABLES[this.table];
    const t = this.table;
    const store = this.store;

    if (this.op.kind === "select") {
      const docs = await store.list(t, this.readFields());
      const rows = (await this.decodeAll(docs)).map((d) => d.row);
      return rows.filter((r) => this.matches(r));
    }

    const op = this.op;
    const staleBlobs: string[] = [];
    const result = await store.runTransaction(async (tx: StoreTx) => {
      const existing = await this.decodeAll(await tx.list(t));
      const byId = new Map(existing.map((d) => [d.id, d]));
      const out: Data[] = [];

      const write = async (mode: "create" | "set", row: Data) => {
        const id = def.key(row);
        const data = await encodeRow(store, t, id, row);
        if (mode === "create") tx.create(t, id, data);
        else tx.set(t, id, data);
        out.push(row);
      };

      if (op.kind === "insert") {
        for (const r of op.rows) await write("create", { ...def.defaults(), ...r });
      } else if (op.kind === "upsert") {
        if (this.conflictCols && this.conflictCols.join() !== def.keyCols.join())
          throw new Error(
            `upsert onConflict ${this.conflictCols} must match key ${def.keyCols} for ${t}`,
          );
        for (const r of op.rows) {
          const prior = byId.get(def.key({ ...def.defaults(), ...r }));
          if (prior) {
            staleBlobs.push(...blobPaths(t, prior.raw));
            await write("set", { ...prior.row, ...r, ...(def.touch ? { updated_at: now() } : {}) });
          } else {
            await write("create", { ...def.defaults(), ...r });
          }
        }
      } else if (op.kind === "update") {
        for (const d of existing) {
          if (!this.matches(d.row)) continue;
          const next = { ...d.row, ...op.patch, ...(def.touch ? { updated_at: now() } : {}) };
          const newId = def.key(next);
          staleBlobs.push(...blobPaths(t, d.raw));
          if (newId !== d.id) {
            tx.delete(t, d.id);
            await write("create", next);
          } else {
            await write("set", next);
          }
        }
      } else if (op.kind === "delete") {
        for (const d of existing) {
          if (!this.matches(d.row)) continue;
          tx.delete(t, d.id);
          staleBlobs.push(...blobPaths(t, d.raw));
          out.push(d.row);
        }
      }
      return out;
    });

    // Best effort: drop sidecar blobs replaced or deleted by this write.
    await Promise.all(staleBlobs.map((p) => store.deleteBlob(p).catch(() => undefined)));
    return this.returning ? result : null;
  }
}

export interface Db {
  from(table: string): QueryBuilder<Row[]>;
  saveInitiative(
    slug: string,
    expectedUpdatedAt: string,
    patch: Data,
    images: { kpiId: string; row: Data | null }[],
  ): Promise<Data | null>;
}

export function createDb(store: DocStore): Db {
  return {
    from: (table: string) => new QueryBuilder(store, table),
    saveInitiative: (slug, expectedUpdatedAt, patch, images) =>
      store.runTransaction(async (tx) => {
        const docs = await tx.list("initiatives");
        const prior = docs.find((doc) => doc.id === TABLES.initiatives.key({ slug }));
        if (!prior) return null;
        const row = await decodeRow(store, "initiatives", prior.data);
        if (row.updated_at !== expectedUpdatedAt) return null;
        const existingImages = images.length ? await tx.list("initiative_kpi_images") : [];
        const next = {
          ...row,
          ...patch,
          updated_at: new Date(
            Math.max(Date.now(), Date.parse(expectedUpdatedAt) + 1),
          ).toISOString(),
        };
        const encoded = await encodeRow(store, "initiatives", prior.id, next);
        tx.set("initiatives", prior.id, encoded);
        for (const change of images) {
          const identity = { initiative_slug: slug, kpi_id: change.kpiId };
          const id = TABLES.initiative_kpi_images.key(identity);
          if (!change.row) tx.delete("initiative_kpi_images", id);
          else {
            const old = existingImages.find((doc) => doc.id === id)?.data;
            tx.set("initiative_kpi_images", id, {
              ...TABLES.initiative_kpi_images.defaults(),
              ...old,
              ...change.row,
              ...identity,
              updated_at: now(),
            });
          }
        }
        return next;
      }),
  };
}
