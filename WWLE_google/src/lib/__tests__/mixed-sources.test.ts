import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { combineSources, sameInitiative } from "@/lib/documentIntake/combine";
import { readSetLabel, readSources, type DeckFile } from "@/lib/documentIntake/readSources";
import { ChunkError, type RunProgress } from "@/lib/documentIntake/runner";
import { draftFromSources, newDocumentId } from "@/lib/initiativeIntake";
import { DraftAutosave } from "@/lib/draft-autosave";
import { groupDraftsBySource, type DraftRecord } from "@/lib/initiative-drafts";
import type { DocumentChunkResponse, IntakeDraftPayload } from "@/lib/initiative-intake-prompt";

const field = (text = "", uncertain: string[] = []) => ({ text, uncertain });
const row = (description: string, owner = "") =>
  ({
    description: field(description),
    owner: field(owner),
    timing: field(),
    controlItem: field(),
    supportingMembers: field(),
    signOffs: field(),
    status: "on_track",
  }) as IntakeDraftPayload["methods"][number];

function payload(title: string, extra: Partial<IntakeDraftPayload> = {}): IntakeDraftPayload {
  return {
    title: field(title),
    category: "",
    subgroup: "",
    leader: field(),
    background: field(),
    goal: field(),
    pillarGoal: field(),
    pillarKpis: field(),
    pillarKpiBox: null,
    methods: [],
    nextActions: [],
    ...extra,
  } as IntakeDraftPayload;
}
const response = (initiatives: IntakeDraftPayload[], extra: Partial<DocumentChunkResponse> = {}): DocumentChunkResponse => ({
  initiatives,
  skippedSlides: [],
  unplaced: [],
  ...extra,
});

const doc = (id = "d1", name = "deck.pptx", slides = [3]) => ({ id, name, slides });

describe("sameInitiative", () => {
  it("matches equal titles and a title that sits wholly inside the other", () => {
    expect(sameInitiative("Reduce food waste", "reduce  food waste!")).toBe(true);
    expect(sameInitiative("PHIL#1 – Reduce food waste across kitchens", "Reduce food waste across kitchens")).toBe(true);
  });
  it("does not match different or empty or very short titles", () => {
    expect(sameInitiative("Reduce food waste", "Volunteer hours")).toBe(false);
    expect(sameInitiative("", "Reduce food waste")).toBe(false);
    expect(sameInitiative("Safety", "Safety training programme")).toBe(false); // too short to trust
  });
});

describe("combineSources", () => {
  it("joins a photo and a deck for the same initiative without losing anything", () => {
    const deck = [
      {
        doc: doc(),
        payload: payload("PHIL#1 – Reduce food waste", {
          sourceSlides: [3],
          methods: [row("Partner with 10 banks", "Rivera"), row("Monthly pickups", "Chen")],
          leader: field("Rivera"),
        }),
      },
    ];
    const photo = payload("Reduce food waste", {
      sourceImages: [0],
      pillarKpiBox: { image: 0, x: 0.1, y: 0.1, w: 0.4, h: 0.3 },
      methods: [row("Monthly pickups", "Chen"), row("Track pounds donated", "Patel")],
      leader: field("R. Rivera"),
    });
    const [out, ...rest] = combineSources(deck, [photo]);
    expect(rest).toEqual([]);
    expect(out.fromImages).toBe(true);
    expect(out.doc?.name).toBe("deck.pptx");
    expect(out.payload.title.text).toBe("PHIL#1 – Reduce food waste"); // deck title kept
    expect(out.payload.methods.map((m) => m.description.text)).toEqual([
      "Partner with 10 banks",
      "Monthly pickups", // identical in both: kept once
      "Track pounds donated",
    ]);
    expect(out.payload.sourceImages).toEqual([0]);
    expect(out.payload.pillarKpiBox).toMatchObject({ x: 0.1 }); // the KPI picture box survives
    expect(out.payload.leader.text).toBe("Rivera / R. Rivera"); // clash: both kept...
    expect(out.payload.leader.uncertain).toEqual(expect.arrayContaining(["Rivera", "R. Rivera"])); // ...and flagged
  });

  it("keeps drafts that match nothing as separate drafts, in order: decks first, then photos", () => {
    const out = combineSources(
      [{ doc: doc(), payload: payload("Alpha initiative plan") }],
      [payload("Beta initiative plan", { sourceImages: [1] })],
    );
    expect(out.map((o) => [o.payload.title.text, o.fromImages, o.doc?.id ?? null])).toEqual([
      ["Alpha initiative plan", false, "d1"],
      ["Beta initiative plan", true, null],
    ]);
  });

  it("uses each deck draft for at most one photo draft", () => {
    const out = combineSources(
      [{ doc: doc(), payload: payload("Reduce food waste") }],
      [payload("Reduce food waste", { sourceImages: [0], methods: [row("a")] }), payload("Reduce food waste", { sourceImages: [1], methods: [row("b")] })],
    );
    expect(out).toHaveLength(2);
    expect(out[0].payload.methods.map((m) => m.description.text)).toEqual(["a"]);
    expect(out[1].payload.methods.map((m) => m.description.text)).toEqual(["b"]);
  });

  it("returns photos unchanged when there are no decks", () => {
    const photos = [payload("One", { sourceImages: [0] }), payload("Two", { sourceImages: [1] })];
    const out = combineSources([], photos);
    expect(out.map((o) => o.payload)).toEqual(photos);
    expect(out.every((o) => o.fromImages && o.doc === null)).toBe(true);
  });
});

// ---------- reading a mixed selection ----------

async function pptx(titles: string[]): Promise<DeckFile> {
  const zip = new JSZip();
  titles.forEach((t, i) => {
    zip.file(
      `ppt/slides/slide${i + 1}.xml`,
      `<p:sld><p:cSld><p:spTree><p:sp><p:txBody><a:p><a:r><a:t>${t}</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>`,
    );
  });
  const bytes = await zip.generateAsync({ type: "uint8array" });
  return {
    id: `doc-${titles[0]}`,
    name: `${titles[0]}.pptx`,
    arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer,
  };
}

const fast = { retryDelaysMs: [0], sleep: async () => undefined, attemptTimeoutMs: 1000 };
const echoDeck = async (c: { text: string; slideNumbers: number[] }) =>
  response(c.slideNumbers.map((n) => payload(`Deck initiative ${n}`, { sourceSlides: [n] })));

describe("readSources", () => {
  it("reads photos and a deck together and combines them", async () => {
    const deck = await pptx(["Reduce food waste"]);
    const result = await readSources(
      { imagePaths: ["a.png", "b.png"], decks: [deck] },
      {
        run: fast,
        callImages: async (paths) => {
          expect(paths).toEqual(["a.png", "b.png"]); // one request for all the photos
          return response([payload("Reduce food waste", { sourceImages: [0, 1], methods: [row("from photo")] })]);
        },
        callChunk: async () => response([payload("Reduce food waste", { sourceSlides: [1], methods: [row("from deck")] })]),
      },
    );
    expect(result.drafts).toHaveLength(1);
    expect(result.drafts[0].payload.methods.map((m) => m.description.text)).toEqual(["from deck", "from photo"]);
    expect(result.drafts[0].doc?.name).toBe("Reduce food waste.pptx");
    expect(result.decks[0]).toMatchObject({ drafts: 1, totalSlides: 1, failedChunks: [] });
    expect(result.imageError).toBeNull();
  });

  it("retries the photo request automatically", async () => {
    let n = 0;
    const result = await readSources(
      { imagePaths: ["a.png"], decks: [] },
      {
        run: fast,
        callImages: async () => {
          n += 1;
          if (n < 3) throw new ChunkError("busy", { status: 503 });
          return response([payload("One", { sourceImages: [0] })]);
        },
        callChunk: echoDeck,
      },
    );
    expect(n).toBe(3);
    expect(result.drafts).toHaveLength(1);
    expect(result.imageError).toBeNull();
  });

  it("keeps the deck's drafts when the photos fail, and says why", async () => {
    const deck = await pptx(["Deck one"]);
    const result = await readSources(
      { imagePaths: ["a.png"], decks: [deck] },
      {
        run: { ...fast, maxAttempts: 2 },
        callImages: async () => {
          throw new ChunkError("photo too blurry", { status: 502 });
        },
        callChunk: echoDeck,
      },
    );
    expect(result.imageError).toBe("photo too blurry");
    expect(result.drafts.map((d) => d.payload.title.text)).toEqual(["Deck initiative 1"]);
  });

  it("an unreadable file is reported and does not stop the others", async () => {
    const good = await pptx(["Good deck"]);
    const bad: DeckFile = { id: "bad", name: "broken.pptx", arrayBuffer: async () => new TextEncoder().encode("not a zip").buffer as ArrayBuffer };
    const result = await readSources({ imagePaths: [], decks: [bad, good] }, { run: fast, callImages: async () => response([]), callChunk: echoDeck });
    expect(result.decks.map((d) => [d.name, d.drafts])).toEqual([["broken.pptx", 0], ["Good deck.pptx", 1]]);
    expect(result.decks[0].failureSummary[0]).toMatch(/not a valid/i);
    expect(result.drafts).toHaveLength(1);
  });

  it("stops everything when the sign-in has expired, and reports the files not read", async () => {
    const a = await pptx(["First"]);
    const b = await pptx(["Second"]);
    let calls = 0;
    const result = await readSources(
      { imagePaths: [], decks: [a, b] },
      {
        run: fast,
        callImages: async () => response([]),
        callChunk: async () => {
          calls += 1;
          throw new ChunkError("Your session expired. Sign in again.", { status: 401, fatal: true, retryable: false });
        },
      },
    );
    expect(calls).toBe(1);
    expect(result.stoppedReason).toMatch(/session expired/);
    expect(result.decks[1].failureSummary[0]).toMatch(/Not read/);
  });

  it("reports progress that only moves forward across several files and ends at 100", async () => {
    const a = await pptx(["Alpha"]);
    const b = await pptx(["Beta"]);
    const seen: number[] = [];
    await readSources(
      { imagePaths: ["x.png"], decks: [a, b] },
      {
        run: fast,
        callImages: async () => response([payload("P", { sourceImages: [0] })]),
        callChunk: echoDeck,
        onProgress: (p) => seen.push(p.percent),
      },
    );
    expect(seen).toEqual([...seen].sort((x, y) => x - y));
    expect(seen.at(-1)).toBe(100);
    expect(seen.filter((p) => p < 100).every((p) => p <= 99)).toBe(true);
  });

  it("names a combined read after its files", () => {
    expect(readSetLabel(["Philanthropy deck.pptx"], 2)).toBe("Philanthropy deck + 2 photos");
    expect(readSetLabel(["A.pptx", "B.pptx"], 0)).toBe("A + B");
    expect(readSetLabel(["A.pptx"], 1)).toBe("A + 1 photo");
  });
});

// ---------- drafts and tabs ----------

describe("draftFromSources", () => {
  const set = { id: "set-1", label: "Deck + 2 photos" };

  it("gives a deck-only draft no source pictures and a photo-backed one exact pictures", () => {
    const deckOnly = draftFromSources(payload("A", { sourceSlides: [2], sourceImages: [1] }), {
      imagePaths: ["a.png", "b.png"],
      fromImages: false,
      doc: doc("d9", "x.pptx", [2]),
      readSet: set,
    });
    expect(deckOnly.sourcePaths).toEqual([]);
    expect(deckOnly.pillarKpiSnip).toBeNull();
    expect(deckOnly.sourceDoc).toEqual({ id: "d9", name: "x.pptx", slides: [2] });

    const joined = draftFromSources(payload("A", { sourceImages: [1], pillarKpiBox: { image: 1, x: 0.1, y: 0.1, w: 0.3, h: 0.3 } }), {
      imagePaths: ["a.png", "b.png"],
      fromImages: true,
      doc: doc("d9", "x.pptx", [2]),
      readSet: set,
    });
    expect(joined.sourcePaths).toEqual(["b.png"]);
    expect(joined.pillarKpiSnip?.sourcePath).toBe("b.png");
    expect(joined.sourceDoc?.id).toBe("d9");
    expect(joined.readSet).toEqual(set);
  });

  it("photo-only reads are exactly what they were before", () => {
    const d = draftFromSources(payload("A", { sourceImages: [0] }), {
      imagePaths: ["a.png"],
      fromImages: true,
      doc: null,
    });
    expect(d.sourcePaths).toEqual(["a.png"]);
    expect(d.sourceDoc).toBeUndefined();
    expect(d.readSet).toBeUndefined();
  });

  it("puts every draft of one combined read in a single tab, whatever its own sources", () => {
    const mk = (d: ReturnType<typeof draftFromSources>): DraftRecord => ({
      id: "",
      targetYear: 2027,
      draft: d,
      sourcePaths: d.sourcePaths,
      publishedSlug: null,
      publishedAt: null,
      updatedAt: new Date().toISOString(),
    });
    const a = draftFromSources(payload("A", { sourceImages: [0] }), { imagePaths: ["a.png"], fromImages: true, doc: doc(), readSet: set });
    const b = draftFromSources(payload("B"), { imagePaths: ["a.png"], fromImages: false, doc: doc(), readSet: set });
    const c = draftFromSources(payload("C", { sourceImages: [0] }), { imagePaths: ["a.png"], fromImages: true, doc: null, readSet: set });
    const groups = groupDraftsBySource([mk(a), mk(b), mk(c)]);
    expect(groups).toHaveLength(1);
    expect(groups[0].key).toBe("set:set-1");
    expect(groups[0].label).toBe("Deck + 2 photos");
    expect(newDocumentId()).not.toBe(newDocumentId());
  });
});

// ---------- draft order ----------

describe("saving several new drafts", () => {
  it("writes them in the order they were queued, even when later ones would be quicker", async () => {
    const started: string[] = [];
    const finished: string[] = [];
    const save = new DraftAutosave({
      save: async (record) => {
        started.push(record.draft.id);
        // the first draft is the slowest: in parallel it would finish last
        await new Promise((r) => setTimeout(r, record.draft.id === "d1" ? 30 : 1));
        finished.push(record.draft.id);
        return { id: `row-${record.draft.id}` };
      },
      saved: () => undefined,
      changed: () => undefined,
      failed: () => undefined,
    });
    const rec = (id: string) => ({ id: "", targetYear: 2027, draft: { id } as never, sourcePaths: [], publishedSlug: null, publishedAt: null, updatedAt: "" }) as DraftRecord;
    save.queue(rec("d1"));
    save.queue(rec("d2"));
    save.queue(rec("d3"));
    await save.flush();
    expect(started).toEqual(["d1", "d2", "d3"]);
    expect(finished).toEqual(["d1", "d2", "d3"]);
  });
});

void ({} as RunProgress);

describe("merging short values", () => {
  it("never treats one name as 'contained' in another, so two people are not collapsed into one", () => {
    const [d] = combineSources(
      [{ doc: doc(), payload: payload("Reduce food waste", { leader: field("Sam") }) }],
      [payload("Reduce food waste", { sourceImages: [0], leader: field("Samuel") })],
    );
    expect(d.payload.leader.text).toBe("Sam / Samuel");
    expect(d.payload.leader.uncertain).toEqual(expect.arrayContaining(["Sam", "Samuel"]));
  });

  it("still lets prose that contains the other prose stand for both", () => {
    const [d] = combineSources(
      [{ doc: doc(), payload: payload("Reduce food waste", { background: field("Surplus is discarded.") }) }],
      [payload("Reduce food waste", { sourceImages: [0], background: field("Surplus is discarded. Pantries report shortages.") })],
    );
    expect(d.payload.background.text).toBe("Surplus is discarded. Pantries report shortages.");
  });
});

describe("the same method in a photo and a deck", () => {
  const full = (description: string, extra: Partial<IntakeDraftPayload["methods"][number]> = {}) => ({
    ...row(description),
    ...extra,
  });

  it("becomes one row with the blanks filled in, and other rows of both sources are kept", () => {
    const deck = [
      {
        doc: doc(),
        payload: payload("Reduce food waste", {
          methods: [
            full("Partner with 10 partners", { owner: field("Rivera"), status: "none" }),
            full("Track results in a dashboard", { owner: field("Patel"), status: "none" }),
          ],
        }),
      },
    ];
    const photo = payload("Reduce food waste", {
      sourceImages: [0],
      methods: [
        full("partner with 10 partners", { timing: field("Q2"), status: "on_track" }),
        full("Run a staff pantry drive", { owner: field("Okafor"), timing: field("Q4"), status: "at_risk" }),
      ],
    });
    const [d] = combineSources(deck, [photo]);
    expect(d.payload.methods.map((m) => m.description.text)).toEqual([
      "Partner with 10 partners",
      "Track results in a dashboard",
      "Run a staff pantry drive",
    ]);
    const first = d.payload.methods[0];
    expect(first.owner.text).toBe("Rivera"); // from the deck
    expect(first.timing.text).toBe("Q2"); // filled in from the photo
    expect(first.status).toBe("on_track"); // deck had none
  });

  it("flags the row for review when both sources give different statuses", () => {
    const [d] = combineSources(
      [{ doc: doc(), payload: payload("Reduce food waste", { methods: [{ ...row("Do the thing"), status: "complete" }] }) }],
      [payload("Reduce food waste", { sourceImages: [0], methods: [{ ...row("Do the thing"), status: "at_risk" }] })],
    );
    expect(d.payload.methods).toHaveLength(1);
    expect(d.payload.methods[0].status).toBe("complete"); // first source (the deck) wins...
    expect(d.payload.methods[0].description.uncertain).toEqual(["Do the thing"]); // ...but a person is asked to confirm
  });

  it("does not use one photo row for two deck rows", () => {
    const [d] = combineSources(
      [{ doc: doc(), payload: payload("Reduce food waste", { methods: [row("Train staff"), row("Train staff")] }) }],
      [payload("Reduce food waste", { sourceImages: [0], methods: [{ ...row("Train staff"), timing: field("Q1") }] })],
    );
    expect(d.payload.methods).toHaveLength(2);
    expect(d.payload.methods[0].timing.text).toBe("Q1");
    expect(d.payload.methods[1].timing.text).toBe("");
  });
});
