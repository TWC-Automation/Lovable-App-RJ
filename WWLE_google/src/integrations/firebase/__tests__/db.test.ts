import { describe, expect, it } from "vitest";
import { createDb } from "../db";
import { MemoryStore } from "../store";
import { applySnapshot, captureLiveSnapshot } from "@/lib/quarterRestore.server";

const fresh = () => {
  const store = new MemoryStore();
  return { store, db: createDb(store) };
};

const initiative = (slug: string, extra: Record<string, unknown> = {}) => ({
  slug,
  title: `Title ${slug}`,
  category: "safety",
  ...extra,
});

describe("Firestore query layer", () => {
  it("inserts with defaults and reads back with order + projection", async () => {
    const { db } = fresh();
    await db
      .from("initiatives")
      .insert([initiative("b", { sort_order: 2 }), initiative("a", { sort_order: 1 })]);
    const { data, error } = await db
      .from("initiatives")
      .select("slug, overall_status, methods")
      .order("sort_order", { ascending: true });
    expect(error).toBeNull();
    expect(data).toEqual([
      { slug: "a", overall_status: "on_track", methods: [] },
      { slug: "b", overall_status: "on_track", methods: [] },
    ]);
  });

  it("enforces unique keys with Postgres-style 23505 errors", async () => {
    const { db } = fresh();
    await db.from("user_roles").insert({ user_id: "u1", role: "admin" });
    const dup = await db.from("user_roles").insert({ user_id: "u1", role: "admin" });
    expect(dup.error?.code).toBe("23505");

    await db.from("quarter_locks").insert({ quarter: 2, year: 2026, snapshot: { a: 1 } });
    const lockDup = await db.from("quarter_locks").insert({ quarter: 2, year: 2026 });
    expect(lockDup.error?.code).toBe("23505");
    expect(lockDup.error?.message).toContain("duplicate"); // lockQuarter.functions.ts checks this
  });

  it("insert().select().maybeSingle() returns the new row (generated id)", async () => {
    const { db } = fresh();
    const { data, error } = await db
      .from("initiative_drafts")
      .insert({ target_year: 2027, payload: { title: "x" } })
      .select("id")
      .maybeSingle();
    expect(error).toBeNull();
    expect(data?.id).toMatch(/[0-9a-f-]{36}/);
  });

  it("update stamps updated_at and supports optimistic locking", async () => {
    const { db } = fresh();
    await db.from("initiatives").insert(initiative("x"));
    const { data: before } = await db
      .from("initiatives")
      .select("updated_at")
      .eq("slug", "x")
      .maybeSingle();
    await new Promise((r) => setTimeout(r, 5));

    const ok = await db
      .from("initiatives")
      .update({ leader: "Bob" })
      .eq("slug", "x")
      .eq("updated_at", before!.updated_at)
      .select("slug, updated_at, leader");
    expect(ok.data).toHaveLength(1);
    expect(ok.data[0].leader).toBe("Bob");
    expect(ok.data[0].updated_at > before!.updated_at).toBe(true);

    // Second save with the stale timestamp matches nothing (conflict detected by caller).
    const stale = await db
      .from("initiatives")
      .update({ leader: "Eve" })
      .eq("slug", "x")
      .eq("updated_at", before!.updated_at)
      .select("slug");
    expect(stale.data).toHaveLength(0);
  });

  it("upsert merges into existing rows and inserts new ones", async () => {
    const { db } = fresh();
    await db.from("pillar_info").insert({ category: "safety", goal_statement: "G", kpis: "K" });
    await db.from("pillar_info").upsert(
      [
        { category: "safety", kpis: "K2" },
        { category: "people", goal_statement: "P" },
      ],
      { onConflict: "category" },
    );
    const { data } = await db
      .from("pillar_info")
      .select("category, goal_statement, kpis")
      .order("category");
    expect(data).toEqual([
      { category: "people", goal_statement: "P", kpis: "" },
      { category: "safety", goal_statement: "G", kpis: "K2" },
    ]);
  });

  it("delete with neq / in filters", async () => {
    const { db } = fresh();
    await db.from("initiatives").insert([initiative("a"), initiative("b"), initiative("c")]);
    await db.from("initiatives").delete().in("slug", ["a", "b"]);
    expect((await db.from("initiatives").select("slug")).data).toEqual([{ slug: "c" }]);
    await db.from("initiatives").delete().neq("slug", "");
    expect((await db.from("initiatives").select("slug")).data).toEqual([]);
  });

  it("maybeSingle errors on multiple rows, returns null on none", async () => {
    const { db } = fresh();
    await db.from("user_roles").insert([
      { user_id: "u1", role: "admin" },
      { user_id: "u1", role: "user" },
    ]);
    expect(
      (await db.from("user_roles").select("role").eq("user_id", "u1").maybeSingle()).error,
    ).not.toBeNull();
    const none = await db.from("user_roles").select("role").eq("user_id", "zz").maybeSingle();
    expect(none).toEqual({ data: null, error: null });
  });

  it("round-trips jsonb (nested arrays) and supports alias:col->key selects", async () => {
    const { db } = fresh();
    const snapshot = { kpiImages: [{ initiativeSlug: "a", grid: [[1, 2], [3]] }], initiatives: [] };
    await db.from("quarter_locks").insert({ quarter: 1, year: 2026, snapshot });
    const { data } = await db.from("quarter_locks").select("kpiImages:snapshot->kpiImages");
    expect(data).toEqual([{ kpiImages: snapshot.kpiImages }]);
  });

  it("moves oversized jsonb values to blob storage and cleans up replaced blobs", async () => {
    const { db, store } = fresh();
    const big = { text: "x".repeat(800_000) };
    await db.from("quarter_drafts").insert({ id: "d1", quarter: 1, year: 2026, snapshot: big });
    expect(store.blobs.size).toBe(1);
    const { data } = await db
      .from("quarter_drafts")
      .select("snapshot")
      .eq("id", "d1")
      .maybeSingle();
    expect(data?.snapshot).toEqual(big);

    await db
      .from("quarter_drafts")
      .update({ snapshot: { small: true } })
      .eq("id", "d1");
    expect(store.blobs.size).toBe(0);
    await db.from("quarter_drafts").delete().eq("id", "d1");
    expect((await db.from("quarter_drafts").select("id")).data).toEqual([]);
  });

  it("rejects unknown tables and mismatched onConflict", async () => {
    const { db } = fresh();
    expect(() => db.from("nope")).toThrow();
    const res = await db.from("initiatives").upsert(initiative("a"), { onConflict: "title" });
    expect(res.error).not.toBeNull();
  });
});

describe("quarter lock / revert logic on the Firestore layer", () => {
  it("captureLiveSnapshot + applySnapshot restores content, removes later initiatives, reverts images", async () => {
    const { db } = fresh();
    await db.from("app_state").insert({ current_quarter: 3, current_year: 2026 });
    await db.from("initiatives").insert([
      initiative("shw-1", {
        sort_order: 0,
        leader: "Ann",
        methods: [
          { id: "m1", status: "on_track", description: "Do X", owner: "Ann", timing: "Q3" },
        ],
      }),
      initiative("op-1", { category: "people", sort_order: 1 }),
    ]);
    await db.from("initiative_kpi_images").insert({
      initiative_slug: "shw-1",
      kpi_id: "k1",
      original_url: "shw-1/k1/original-1.png",
    });

    const snap = await captureLiveSnapshot(db, 3, 2026);

    // Later changes that the revert must undo.
    await db.from("initiatives").update({ leader: "Changed" }).eq("slug", "shw-1");
    await db.from("initiatives").insert(initiative("new-1"));
    await db.from("initiative_kpi_images").delete().neq("initiative_slug", "");
    await db.from("app_state").update({ current_quarter: 4 }).eq("id", true);

    const result = await applySnapshot(db, JSON.parse(JSON.stringify(snap)));
    expect(result).toMatchObject({ quarter: 3, year: 2026, restoredCount: 2, removedCount: 1 });

    const { data: rows } = await db
      .from("initiatives")
      .select("slug, leader, methods")
      .order("sort_order");
    expect(rows.map((r) => r.slug)).toEqual(["shw-1", "op-1"]);
    expect(rows[0].leader).toBe("Ann");
    expect(rows[0].methods[0].description).toBe("Do X");

    const { data: imgs } = await db
      .from("initiative_kpi_images")
      .select("initiative_slug, original_url");
    expect(imgs).toEqual([{ initiative_slug: "shw-1", original_url: "shw-1/k1/original-1.png" }]);

    const { data: state } = await db
      .from("app_state")
      .select("current_quarter")
      .eq("id", true)
      .maybeSingle();
    expect(state?.current_quarter).toBe(3);
  });
});
