import { beforeEach, expect, it, vi } from "vitest";
import { createDb, type Db } from "@/integrations/firebase/db";
import { MemoryStore } from "@/integrations/firebase/store";

const captured = vi.hoisted(() => ({
  handler: null as
    | null
    | ((args: {
        data: { initiatives: unknown[] };
        context: { db: Db; userId: string };
      }) => Promise<{
        archiveId: string;
        snapshot: unknown;
        currentQuarter: number;
        currentYear: number;
      }>),
}));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    const builder = {
      middleware: () => builder,
      inputValidator: () => builder,
      handler: (fn: typeof captured.handler) => {
        captured.handler = fn;
        return fn;
      },
    };
    return builder;
  },
}));
vi.mock("@/integrations/firebase/auth-middleware", () => ({ requireAuth: {} }));
import "../lockQuarter.functions";

let db: Db;
beforeEach(async () => {
  db = createDb(new MemoryStore());
  await db
    .from("app_state")
    .insert({ current_quarter: 1, current_year: 2027, include_pillar_scorecards: false });
  await db.from("user_roles").insert({ user_id: "admin", role: "admin" });
});

it("returns the locked snapshot and archive identity while advancing only the active quarter", async () => {
  const initiatives = [{ slug: "near-miss", title: "Q1 data", kpis: [] }];
  const result = await captured.handler!({
    data: { initiatives },
    context: { db, userId: "admin" },
  });
  expect(result.currentQuarter).toBe(2);
  expect(result.currentYear).toBe(2027);
  expect(result.archiveId).toMatch(/^[a-f0-9-]{36}$/);
  expect(result.snapshot).toMatchObject({
    quarter: 1,
    year: 2027,
    includeSummaries: false,
    initiatives,
  });
  initiatives[0].title = "Q2 update";
  await db.from("app_state").update({ include_pillar_scorecards: true }).eq("id", true);
  const { data: archive } = await db
    .from("quarter_locks")
    .select("snapshot")
    .eq("id", result.archiveId)
    .maybeSingle();
  expect(archive?.snapshot).toMatchObject({
    includeSummaries: false,
    initiatives: [{ title: "Q1 data" }],
  });
});

it("rejects a non-admin without advancing the quarter", async () => {
  await expect(
    captured.handler!({ data: { initiatives: [] }, context: { db, userId: "member" } }),
  ).rejects.toThrow("Forbidden");
  const { data } = await db
    .from("app_state")
    .select("current_quarter")
    .eq("id", true)
    .maybeSingle();
  expect(data?.current_quarter).toBe(1);
});
