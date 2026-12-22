import { beforeEach, expect, it, vi } from "vitest";
import { createDb, type Db } from "@/integrations/firebase/db";
import { MemoryStore, type StoreTx } from "@/integrations/firebase/store";
import { draftFromPayload } from "@/lib/initiativeIntake";
import { parseIntakeResponse } from "@/lib/initiative-intake-prompt";
import { captureLiveSnapshot } from "@/lib/quarterRestore.server";

vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    let validate = (value: unknown): unknown => value;
    const builder = {
      middleware: () => builder,
      inputValidator: (fn: typeof validate) => {
        validate = fn;
        return builder;
      },
      handler: (fn: (args: unknown) => unknown) => (args: { data: unknown; context: unknown }) =>
        fn({ ...args, data: validate(args.data) }),
    };
    return builder;
  },
}));
vi.mock("@/integrations/firebase/auth-middleware", () => ({ requireAuth: {} }));
import { saveInitiative } from "@/lib/initiatives/save.functions";
import { lockAndAdvanceQuarter } from "@/lib/lockQuarter.functions";
import { publishDraftYear } from "@/lib/initiative-drafts.functions";
import { revertToQuarter, restoreQuarterDraft } from "@/lib/revertQuarter.functions";

// Invoke the real handler and validator with an isolated authenticated test context.
function call(fn: unknown, data: unknown, db: Db, userId = "admin") {
  return (fn as (args: unknown) => Promise<Record<string, unknown>>)({
    data,
    context: { db, userId, claims: { email: "actual-editor@example.test" } },
  });
}
let db: Db;
beforeEach(async () => {
  db = createDb(new MemoryStore());
  await db.from("app_state").insert({ current_quarter: 1, current_year: 2027 });
  await db.from("user_roles").insert({ user_id: "admin", role: "admin" });
  await db.from("initiatives").insert({
    slug: "test",
    category: "safety",
    subgroup: "",
    title: "Q1 title",
    leader: "Owner",
    overall_status: "on_track",
    background: "",
    goal: "",
    current_results: "",
    methods: [],
    next_actions: [],
    kpis: [],
    updated_by: "previous-editor",
  });
});
async function live() {
  return (await db.from("initiatives").select("*").eq("slug", "test").maybeSingle()).data!;
}
it("saves images and text together, records authenticated editor and rejects stale writes", async () => {
  const row = await live();
  const data = {
    slug: "test",
    expectedUpdatedAt: row.updated_at,
    subgroup: "",
    title: "Edited",
    leader: "Owner",
    overallStatus: "on_track",
    background: "",
    goal: "",
    currentResults: "",
    methods: [],
    nextActions: [],
    updatedBy: "forged-editor",
    kpis: [{ id: "chart", name: "", unit: "", mode: "image", series: [] }],
    kpiImages: [
      {
        kpiId: "chart",
        row: { original_url: "test.png", stylized_url: null, selected: "original" },
      },
    ],
  };
  await call(saveInitiative, data, db, "member");
  expect((await live()).updated_by).toBe("actual-editor@example.test");
  await expect(
    call(
      saveInitiative,
      { ...data, title: "Stale", kpiImages: [{ kpiId: "chart", row: null }] },
      db,
    ),
  ).rejects.toThrow("changed by someone else");
  expect((await live()).title).toBe("Edited");
  expect((await db.from("initiative_kpi_images").select("*")).data).toHaveLength(1);
  await expect(
    call(saveInitiative, { ...data, expectedUpdatedAt: (await live()).updated_at, kpis: [] }, db),
  ).rejects.toThrow("must belong");
});
it("locks Q1, isolates Q2 edits, reverts and restores the automatic safety copy", async () => {
  const snapshot = await captureLiveSnapshot(db, 1, 2027);
  const locked = await call(lockAndAdvanceQuarter, { initiatives: snapshot.initiatives }, db);
  await db.from("initiatives").update({ title: "Q2 title" }).eq("slug", "test");
  const archived = (
    await db.from("quarter_locks").select("*").eq("id", locked.archiveId).maybeSingle()
  ).data!;
  expect(archived.snapshot.initiatives[0].title).toBe("Q1 title");
  await expect(
    call(
      revertToQuarter,
      { id: locked.archiveId, confirm: true, confirmQuarterLabel: "Q2 2027" },
      db,
    ),
  ).rejects.toThrow("does not match");
  await expect(
    call(
      revertToQuarter,
      { id: locked.archiveId, confirm: true, confirmQuarterLabel: "Q1 2027" },
      db,
      "member",
    ),
  ).rejects.toThrow("Forbidden");
  const reverted = await call(
    revertToQuarter,
    { id: locked.archiveId, confirm: true, confirmQuarterLabel: "Q1 2027" },
    db,
  );
  expect((await live()).title).toBe("Q1 title");
  expect((await db.from("quarter_locks").select("*")).data).toHaveLength(0);
  await call(
    restoreQuarterDraft,
    { id: reverted.draftId, confirm: true, confirmQuarterLabel: "Q2 2027" },
    db,
  );
  expect((await live()).title).toBe("Q2 title");
  expect((await db.from("app_state").select("*").maybeSingle()).data?.current_quarter).toBe(2);
});
it("publishes a new year with an archive, then preserves quarterly progress on republish", async () => {
  const parsed = parseIntakeResponse(
    JSON.stringify({
      initiatives: [{ title: { text: "New initiative", uncertain: [] }, category: "safety" }],
    }),
  )!;
  const draft = draftFromPayload(parsed.initiatives[0], ["a.png"]);
  await db
    .from("initiative_drafts")
    .insert({ target_year: 2028, payload: draft, source_paths: ["a.png"] });
  await expect(
    call(publishDraftYear, { targetYear: 2028, confirmYear: "2027" }, db),
  ).rejects.toThrow("does not match");
  await expect(
    call(publishDraftYear, { targetYear: 2028, confirmYear: "2028" }, db, "member"),
  ).rejects.toThrow("Only site admins");
  const first = await call(publishDraftYear, { targetYear: 2028, confirmYear: "2028" }, db);
  expect(first).toMatchObject({ firstPublish: true, added: 1 });
  expect((await db.from("quarter_locks").select("*")).data?.[0].snapshot.initiatives[0].title).toBe(
    "Q1 title",
  );
  const published = (await db.from("initiatives").select("*").maybeSingle()).data!;
  await db
    .from("initiatives")
    .update({ current_results: "Quarterly progress" })
    .eq("slug", published.slug);
  const second = await call(publishDraftYear, { targetYear: 2028, confirmYear: "2028" }, db);
  expect(second).toMatchObject({ firstPublish: false, updated: 1 });
  expect((await db.from("initiatives").select("*").maybeSingle()).data?.current_results).toBe(
    "Quarterly progress",
  );
});

it("rolls back the initiative if an image write fails", async () => {
  class FailingStore extends MemoryStore {
    failImages = false;
    override runTransaction<T>(fn: (tx: StoreTx) => Promise<T>): Promise<T> {
      return super.runTransaction((tx) =>
        fn({
          ...tx,
          set: (collection, id, data) => {
            if (this.failImages && collection === "initiative_kpi_images")
              throw new Error("image write failed");
            tx.set(collection, id, data);
          },
        }),
      );
    }
  }
  const store = new FailingStore();
  const isolated = createDb(store);
  await isolated.from("initiatives").insert({ slug: "test", title: "Original" });
  const row = (await isolated.from("initiatives").select("*").maybeSingle()).data!;
  store.failImages = true;
  await expect(
    isolated.saveInitiative("test", row.updated_at, { title: "Changed" }, [
      {
        kpiId: "chart",
        row: { original_url: "test.png", stylized_url: null, selected: "original" },
      },
    ]),
  ).rejects.toThrow("image write failed");
  expect((await isolated.from("initiatives").select("*").maybeSingle()).data?.title).toBe(
    "Original",
  );
});
