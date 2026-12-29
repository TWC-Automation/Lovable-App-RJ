import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { planChunks, renderSlide, slideLabel, splitChunk, type DocumentChunk } from "@/lib/documentIntake/chunking";
import { continues, mergeChunkResults, titleKey } from "@/lib/documentIntake/merge";
import { DocumentReadError, parseSlideXml, readPptx, type DeckContent } from "@/lib/documentIntake/pptx";
import { readChunks, readDocument } from "@/lib/documentIntake/readDocument";
import {
  ChunkError,
  overallPercent,
  progressMessage,
  runChunks,
  type RunProgress,
} from "@/lib/documentIntake/runner";
import {
  parseDocumentChunkResponse,
  type DocumentChunkResponse,
  type IntakeDraftPayload,
} from "@/lib/initiative-intake-prompt";
import { draftFromDocumentPayload } from "@/lib/initiativeIntake";
import { flagTitlesNotFromOneLine } from "@/lib/documentIntake/verify";
import { DOCUMENT_PROMPT } from "@/lib/initiative-intake-prompt";
import { groupDraftsBySource, type DraftRecord } from "@/lib/initiative-drafts";

// ---------- helpers ----------

const field = (text = "") => ({ text, uncertain: [] as string[] });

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

const row = (description: string, timing = "") =>
  ({
    description: field(description),
    owner: field(),
    timing: field(timing),
    controlItem: field(),
    supportingMembers: field(),
    signOffs: field(),
    status: "none",
  }) as IntakeDraftPayload["methods"][number];

const response = (
  initiatives: IntakeDraftPayload[],
  extra: Partial<DocumentChunkResponse> = {},
): DocumentChunkResponse => ({ initiatives, skippedSlides: [], unplaced: [], ...extra });

const para = (text: string) => `<a:p><a:r><a:t>${text}</a:t></a:r></a:p>`;
const shape = (text: string, ph = "") =>
  `<p:sp><p:nvSpPr><p:nvPr>${ph ? `<p:ph type="${ph}"/>` : ""}</p:nvPr></p:nvSpPr><p:txBody>${text
    .split("\n")
    .map(para)
    .join("")}</p:txBody></p:sp>`;
const table = (rows: string[][]) =>
  `<p:graphicFrame><a:graphic><a:graphicData><a:tbl>${rows
    .map((r) => `<a:tr>${r.map((c) => `<a:tc><a:txBody>${para(c)}</a:txBody><a:tcPr/></a:tc>`).join("")}</a:tr>`)
    .join("")}</a:tbl></a:graphicData></a:graphic></p:graphicFrame>`;

async function buildPptx(
  slides: { xml: string; notes?: string }[],
  order?: number[],
): Promise<Uint8Array> {
  const zip = new JSZip();
  slides.forEach((s, i) => {
    const n = i + 1;
    zip.file(`ppt/slides/slide${n}.xml`, `<p:sld><p:cSld><p:spTree>${s.xml}</p:spTree></p:cSld></p:sld>`);
    if (s.notes) {
      zip.file(
        `ppt/slides/_rels/slide${n}.xml.rels`,
        `<Relationships><Relationship Id="rId1" Target="../notesSlides/notesSlide${n}.xml"/></Relationships>`,
      );
      zip.file(
        `ppt/notesSlides/notesSlide${n}.xml`,
        `<p:notes><p:cSld><p:spTree>${shape("", "sldImg")}${shape(s.notes, "body")}</p:spTree></p:cSld></p:notes>`,
      );
    }
  });
  const ids = order ?? slides.map((_, i) => i + 1);
  zip.file(
    "ppt/_rels/presentation.xml.rels",
    `<Relationships>${slides
      .map((_, i) => `<Relationship Id="rId${i + 1}" Target="slides/slide${i + 1}.xml"/>`)
      .join("")}</Relationships>`,
  );
  zip.file(
    "ppt/presentation.xml",
    `<p:presentation><p:sldIdLst>${ids
      .map((n, i) => `<p:sldId id="${256 + i}" r:id="rId${n}"/>`)
      .join("")}</p:sldIdLst></p:presentation>`,
  );
  return zip.generateAsync({ type: "uint8array" });
}

const instantRun = { retryDelaysMs: [0], sleep: async () => undefined, attemptTimeoutMs: 1_000 };

// ---------- pptx reader ----------

describe("pptx reader", () => {
  it("reads shapes, tables and notes, skipping slide-number placeholders", async () => {
    const data = await buildPptx([
      {
        xml:
          shape("PHIL#1 Support Teams & Causes") +
          shape("7", "sldNum") +
          table([
            ["Method", "Who", "Timing"],
            ["Run the drive", "Sam", "Q2"],
          ]) +
          "<p:pic></p:pic>",
        notes: "Remember the budget",
      },
    ]);
    const deck = await readPptx(data, "deck.pptx");
    expect(deck.slides).toHaveLength(1);
    const [slide] = deck.slides;
    expect(slide.blocks[0]).toEqual({ kind: "text", text: "PHIL#1 Support Teams & Causes" });
    expect(slide.blocks).toHaveLength(2); // the slide number is not content
    expect(slide.blocks[1]).toEqual({
      kind: "table",
      rows: [
        ["Method", "Who", "Timing"],
        ["Run the drive", "Sam", "Q2"],
      ],
    });
    expect(slide.notes).toBe("Remember the budget");
    expect(slide.pictureCount).toBe(1);
  });

  it("follows the order in presentation.xml, not the file names", async () => {
    const data = await buildPptx([{ xml: shape("first file") }, { xml: shape("second file") }], [2, 1]);
    const deck = await readPptx(data, "deck.pptx");
    expect(deck.slides.map((s) => s.number)).toEqual([1, 2]);
    expect(deck.slides[0].blocks[0]).toEqual({ kind: "text", text: "second file" });
  });

  it("decodes entities and keeps line breaks", () => {
    const { blocks } = parseSlideXml(
      `<p:sp><p:txBody><a:p><a:r><a:t>A &amp; B &#233;</a:t></a:r><a:br/><a:r><a:t>line 2</a:t></a:r></a:p></p:txBody></p:sp>`,
    );
    expect(blocks).toEqual([{ kind: "text", text: "A & B é\nline 2" }]);
  });

  it("rejects empty, non-zip and slide-less files with clear messages", async () => {
    await expect(readPptx(new Uint8Array(0), "a.pptx")).rejects.toThrow(DocumentReadError);
    await expect(readPptx(new TextEncoder().encode("not a zip"), "a.pptx")).rejects.toThrow(/not a valid/);
    const empty = await new JSZip().file("x.txt", "hi").generateAsync({ type: "uint8array" });
    await expect(readPptx(empty, "a.pptx")).rejects.toThrow(/No slides/);
  });
});

// ---------- chunking ----------

function deckOf(texts: string[][]): DeckContent {
  return {
    name: "d.pptx",
    slides: texts.map((blocks, i) => ({
      number: i + 1,
      blocks: blocks.map((text) => ({ kind: "text" as const, text })),
      notes: "",
      pictureCount: 0,
    })),
  };
}

describe("planChunks", () => {
  it("puts a small deck in one chunk and reports empty slides", () => {
    const plan = planChunks(deckOf([["cover"], [], ["initiative"]]));
    expect(plan.chunks).toHaveLength(1);
    expect(plan.chunks[0].slideNumbers).toEqual([1, 3]);
    expect(plan.emptySlides).toEqual([2]);
    expect(plan.chunks[0]).toMatchObject({ index: 0, total: 1 });
  });

  it("starts a new chunk at the slide limit and at the size budget", () => {
    const bySlides = planChunks(deckOf(Array.from({ length: 9 }, (_, i) => [`s${i}`])), { maxSlides: 4 });
    expect(bySlides.chunks.map((c) => c.slideNumbers.length)).toEqual([4, 4, 1]);
    const bySize = planChunks(deckOf([["a".repeat(60)], ["b".repeat(60)], ["c".repeat(60)]]), { charBudget: 150 });
    expect(bySize.chunks.length).toBeGreaterThan(1);
    expect(bySize.chunks.every((c, i) => c.index === i && c.total === bySize.chunks.length)).toBe(true);
  });

  it("splits one oversized slide by lines without losing any text", () => {
    const lines = Array.from({ length: 40 }, (_, i) => `line-${i}-${"x".repeat(20)}`);
    const plan = planChunks(deckOf([[lines.join("\n")]]), { charBudget: 200 });
    expect(plan.chunks.length).toBeGreaterThan(2);
    const joined = plan.chunks.map((c) => c.text).join("\n");
    for (const l of lines) expect(joined).toContain(l);
    expect(plan.chunks.every((c) => c.text.length <= 260)).toBe(true);
    expect(plan.chunks.every((c) => c.slideNumbers.join() === "1")).toBe(true);
  });

  it("cuts a single line longer than the budget instead of dropping it", () => {
    const plan = planChunks(deckOf([["z".repeat(500)]]), { charBudget: 100 });
    const zs = plan.chunks.map((c) => (c.text.match(/z/g) ?? []).length).reduce((a, b) => a + b, 0);
    expect(zs).toBe(500);
  });

  it("returns no chunks for a deck with nothing in it", () => {
    expect(planChunks(deckOf([[], []])).chunks).toEqual([]);
  });

  it("renders tables, notes and pictures for the model", () => {
    const text = renderSlide({
      number: 3,
      blocks: [{ kind: "table", rows: [["a", "b"]] }],
      notes: "n",
      pictureCount: 2,
    });
    expect(text).toContain("=== SLIDE 3 ===");
    expect(text).toContain("a | b");
    expect(text).toContain("[SPEAKER NOTES] n");
    expect(text).toContain("2 pictures");
  });

  it("labels slide ranges", () => {
    expect(slideLabel([3])).toBe("slide 3");
    expect(slideLabel([5, 3, 4])).toBe("slides 3–5");
  });
});

// ---------- runner ----------

const chunk = (index: number, total = 3) => ({ index, total, slideNumbers: [index + 1], text: `t${index}` });

describe("runChunks", () => {
  it("returns results in chunk order even when they finish out of order", async () => {
    const chunks = [chunk(0), chunk(1), chunk(2)];
    const delays = [30, 5, 15];
    const out = await runChunks(
      chunks,
      async (c) => {
        await new Promise((r) => setTimeout(r, delays[c.index]));
        return response([payload(`T${c.index}`)]);
      },
      { ...instantRun, concurrency: 3 },
    );
    expect(out.failures).toEqual([]);
    expect(out.results.map((r) => r?.initiatives[0].title.text)).toEqual(["T0", "T1", "T2"]);
  });

  it("retries a failing chunk automatically and then succeeds", async () => {
    const calls: number[] = [];
    const out = await runChunks(
      [chunk(0, 1)],
      async () => {
        calls.push(1);
        if (calls.length < 3) throw new ChunkError("busy", { status: 503 });
        return response([payload("ok")]);
      },
      instantRun,
    );
    expect(calls).toHaveLength(3);
    expect(out.failures).toEqual([]);
    expect(out.results[0]?.initiatives[0].title.text).toBe("ok");
  });

  it("treats unknown errors (e.g. a dropped connection) as retryable", async () => {
    let n = 0;
    const out = await runChunks(
      [chunk(0, 1)],
      async () => {
        n += 1;
        if (n === 1) throw new TypeError("fetch failed");
        return response([]);
      },
      instantRun,
    );
    expect(n).toBe(2);
    expect(out.failures).toEqual([]);
  });

  it("gives up after the attempt limit but keeps the other chunks", async () => {
    let bad = 0;
    const out = await runChunks(
      [chunk(0), chunk(1), chunk(2)],
      async (c) => {
        if (c.index === 1) {
          bad += 1;
          throw new ChunkError("still broken", { status: 502 });
        }
        return response([payload(`T${c.index}`)]);
      },
      { ...instantRun, maxAttempts: 3 },
    );
    expect(bad).toBe(3);
    expect(out.results[0]).not.toBeNull();
    expect(out.results[1]).toBeNull();
    expect(out.results[2]).not.toBeNull();
    expect(out.failures).toEqual([
      { index: 1, slideNumbers: [2], message: "still broken", attempts: 3, chunk: chunk(1) },
    ]);
  });

  it("does not retry an error that cannot be fixed by retrying", async () => {
    let n = 0;
    const out = await runChunks(
      [chunk(0, 1)],
      async () => {
        n += 1;
        throw new ChunkError("bad request", { status: 400, retryable: false });
      },
      instantRun,
    );
    expect(n).toBe(1);
    expect(out.failures[0].attempts).toBe(1);
  });

  it("stops the run on a fatal error and reports the untried chunks", async () => {
    const tried: number[] = [];
    const out = await runChunks(
      [chunk(0), chunk(1), chunk(2), chunk(3)],
      async (c) => {
        tried.push(c.index);
        throw new ChunkError("Your session expired. Sign in again.", { status: 401, fatal: true, retryable: false });
      },
      { ...instantRun, concurrency: 1 },
    );
    expect(tried).toEqual([0]);
    expect(out.stoppedReason).toMatch(/session expired/);
    expect(out.failures.map((f) => f.index)).toEqual([0, 1, 2, 3]);
  });

  it("times out a slow attempt and tries again", async () => {
    let n = 0;
    const out = await runChunks(
      [chunk(0, 1)],
      async () => {
        n += 1;
        if (n === 1) await new Promise((r) => setTimeout(r, 200));
        return response([payload("fast")]);
      },
      { ...instantRun, attemptTimeoutMs: 20 },
    );
    expect(n).toBe(2);
    expect(out.results[0]?.initiatives[0].title.text).toBe("fast");
  });

  it("waits longer after a 429 than after another error", async () => {
    const waits: number[] = [];
    let n = 0;
    await runChunks(
      [chunk(0, 1)],
      async () => {
        n += 1;
        if (n <= 2) throw new ChunkError("slow down", { status: n === 1 ? 429 : 503 });
        return response([]);
      },
      { ...instantRun, retryDelaysMs: [1000], random: () => 0.5, sleep: async (ms) => void waits.push(ms) },
    );
    expect(waits).toEqual([2000, 1000]);
  });

  it("never runs more chunks at once than the concurrency limit", async () => {
    let live = 0;
    let peak = 0;
    await runChunks(
      Array.from({ length: 8 }, (_, i) => chunk(i, 8)),
      async () => {
        live += 1;
        peak = Math.max(peak, live);
        await new Promise((r) => setTimeout(r, 5));
        live -= 1;
        return response([]);
      },
      { ...instantRun, concurrency: 2 },
    );
    expect(peak).toBe(2);
  });

  it("reports progress that only moves forward and ends complete", async () => {
    const seen: RunProgress[] = [];
    let n = 0;
    await runChunks(
      [chunk(0), chunk(1), chunk(2)],
      async (c) => {
        if (c.index === 1 && (n += 1) < 3) throw new ChunkError("blip", { status: 503 });
        return response([]);
      },
      { ...instantRun, concurrency: 2, onProgress: (p) => seen.push({ ...p }) },
    );
    const dones = seen.map((p) => p.done);
    expect(dones).toEqual([...dones].sort((a, b) => a - b));
    expect(seen.at(-1)).toMatchObject({ total: 3, done: 3, succeeded: 3, failed: 0 });
    expect(seen.some((p) => p.retrying.length > 0)).toBe(true);
    const percents = seen.map((p) => overallPercent("analysing", p));
    expect(percents).toEqual([...percents].sort((a, b) => a - b));
  });

  it("handles an empty chunk list", async () => {
    const out = await runChunks([], async () => response([]), instantRun);
    expect(out).toEqual({ results: [], failures: [], stoppedReason: null });
  });
});

describe("progress", () => {
  const base: RunProgress = { total: 4, done: 0, succeeded: 0, failed: 0, active: [], retrying: [], splitting: [] };
  it("stays in range and moves only with finished chunks", () => {
    expect(overallPercent("reading", base)).toBeLessThan(overallPercent("analysing", base));
    expect(overallPercent("analysing", { ...base, done: 2 })).toBeGreaterThan(overallPercent("analysing", base));
    expect(overallPercent("analysing", { ...base, done: 4 })).toBeLessThan(overallPercent("combining", base));
    expect(overallPercent("done", base)).toBe(100);
    for (let done = 0; done <= 4; done += 1) {
      const p = overallPercent("analysing", { ...base, done });
      expect(p).toBeGreaterThanOrEqual(0);
      expect(p).toBeLessThanOrEqual(95);
    }
  });
  it("describes a retry in plain words", () => {
    expect(progressMessage("analysing", { ...base, retrying: [{ index: 2, attempt: 2, delayMs: 100 }] })).toMatch(
      /Part 3 of 4.*attempt 2/,
    );
    expect(progressMessage("analysing", { ...base, done: 1 })).toMatch(/1 of 4/);
  });
});

// ---------- merge ----------

describe("mergeChunkResults", () => {
  it("joins an initiative split across two neighbouring chunks", () => {
    const merged = mergeChunkResults([
      response([payload("PHIL#1 Teams", { sourceSlides: [2], methods: [row("A", "Q1"), row("B", "Q2")] })]),
      response([payload("PHIL#1 Teams (continued)", { sourceSlides: [3], methods: [row("B", "Q2"), row("C", "Q3")] })]),
    ]);
    expect(merged.initiatives).toHaveLength(1);
    expect(merged.initiatives[0].sourceSlides).toEqual([2, 3]);
    expect(merged.initiatives[0].methods.map((m) => m.description.text)).toEqual(["A", "B", "C"]);
  });

  it("keeps separate initiatives apart, including identical titles that are not neighbours", () => {
    const merged = mergeChunkResults([
      response([payload("One"), payload("Two")]),
      response([payload("One")]),
    ]);
    expect(merged.initiatives.map((d) => d.title.text)).toEqual(["One", "Two", "One"]);
  });

  it("keeps both texts and flags them when a field clashes, never overwriting", () => {
    const merged = mergeChunkResults([
      response([payload("X", { leader: field("Ann"), background: field("Why part one.") })]),
      response([payload("X", { leader: field("Bob"), background: field("Why part two.") })]),
    ]);
    const [d] = merged.initiatives;
    expect(d.leader.text).toBe("Ann / Bob");
    expect(d.leader.uncertain).toEqual(expect.arrayContaining(["Ann", "Bob"]));
    expect(d.background.text).toBe("Why part one.\nWhy part two.");
    // every flag is a substring of the text, so the review screen can highlight it
    for (const f of [d.leader, d.background]) for (const u of f.uncertain) expect(f.text).toContain(u);
  });

  it("skips failed chunks, lists skipped slides minus used ones, and collects unplaced text once", () => {
    const merged = mergeChunkResults([
      response([payload("A", { sourceSlides: [2] })], { skippedSlides: [1, 2], unplaced: ["stray"] }),
      null,
      response([], { skippedSlides: [9], unplaced: ["stray", "other"] }),
    ]);
    expect(merged.initiatives).toHaveLength(1);
    expect(merged.skippedSlides).toEqual([1, 9]);
    expect(merged.unplaced).toEqual(["stray", "other"]);
  });

  it("normalises titles for matching", () => {
    expect(titleKey("PHIL#1 — Teams (cont.)")).toBe(titleKey("phil 1 teams"));
  });
});

// ---------- model response ----------

describe("parseDocumentChunkResponse", () => {
  it("accepts fenced JSON, a 'none' status and defaults", () => {
    const parsed = parseDocumentChunkResponse(
      '```json\n{"initiatives":[{"sourceSlides":[2],"title":{"text":"T","uncertain":[]},"category":"nope",' +
        '"methods":[{"description":{"text":"m"},"status":"none"}]}]}\n```',
    );
    expect(parsed?.initiatives[0].methods[0].status).toBe("none");
    expect(parsed?.initiatives[0].category).toBe(""); // unknown pillar dropped
    expect(parsed?.skippedSlides).toEqual([]);
    expect(parsed?.unplaced).toEqual([]);
  });

  it("returns null for unusable output", () => {
    expect(parseDocumentChunkResponse("sorry, no")).toBeNull();
    expect(parseDocumentChunkResponse('{"initiatives":"x"}')).toBeNull();
  });
});

// ---------- end to end ----------

describe("readDocument", () => {
  const deckBytes = () =>
    buildPptx(
      Array.from({ length: 6 }, (_, i) => ({
        xml: shape(`PHIL#${i + 1}`) + table([["Method", "Who"], [`do ${i + 1}`, "Sam"]]),
      })),
    );
  const file = async (name = "deck.pptx") => {
    const bytes = await deckBytes();
    return { name, arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer };
  };

  it("reads a deck in parts, reports honest progress and builds drafts", async () => {
    const progress: number[] = [];
    const result = await readDocument(await file(), {
      call: async (c) =>
        response(c.slideNumbers.map((n) => payload(`PHIL#${n}`, { sourceSlides: [n] }))),
      run: instantRun,
      onProgress: (p) => progress.push(p.percent),
    });
    expect(result.initiatives.map((d) => d.title.text)).toEqual(
      Array.from({ length: 6 }, (_, i) => `PHIL#${i + 1}`),
    );
    expect(result.failures).toEqual([]);
    expect(progress).toEqual([...progress].sort((a, b) => a - b));
    expect(progress.at(-1)).toBe(100);
  });

  it("keeps the parts that worked when one part fails for good, then reads only the failed part again", async () => {
    let healthy = false;
    const call = async (c: { slideNumbers: number[] }) => {
      if (c.slideNumbers.includes(5) && !healthy) throw new ChunkError("down", { status: 502 });
      return response(c.slideNumbers.map((n) => payload(`PHIL#${n}`, { sourceSlides: [n] })));
    };
    const first = await readDocument(await file(), { call, run: { ...instantRun, maxAttempts: 2 } });
    expect(first.failedChunks.length).toBe(1);
    expect(first.failureSummary[0]).toMatch(/slides? [\d–]+/);
    const readTitles = first.initiatives.map((d) => d.title.text);
    expect(readTitles).toContain("PHIL#1");
    expect(readTitles).not.toContain("PHIL#5");

    healthy = true;
    const calls: number[][] = [];
    const again = await readChunks(
      first.failedChunks,
      {
        call: async (c) => {
          calls.push(c.slideNumbers);
          return call(c);
        },
        run: instantRun,
      },
      { name: "deck.pptx", totalSlides: 6, emptySlides: [] },
    );
    expect(again.failures).toEqual([]);
    expect(calls).toHaveLength(1);
    expect(again.initiatives.map((d) => d.title.text)).toContain("PHIL#5");
  });

  it("refuses other file types and files with no text before any request is made", async () => {
    let called = false;
    const call = async () => {
      called = true;
      return response([]);
    };
    await expect(
      readDocument({ name: "a.doc", arrayBuffer: async () => new ArrayBuffer(4) }, { call }),
    ).rejects.toThrow(/PowerPoint/i);
    const blank = await buildPptx([{ xml: "" }]);
    await expect(
      readDocument(
        { name: "blank.pptx", arrayBuffer: async () => blank.buffer.slice(blank.byteOffset, blank.byteOffset + blank.byteLength) as ArrayBuffer },
        { call },
      ),
    ).rejects.toThrow(/no text/i);
    expect(called).toBe(false);
  });
});

// ---------- drafts from documents ----------

describe("document drafts", () => {
  it("keep their file and slides, have no source pictures, and form one tab per upload", () => {
    const doc = { id: "doc-1", name: "2026 Philanthropy.pptx" };
    const a = draftFromDocumentPayload(payload("One", { sourceSlides: [2, 3], category: "philanthropy" }), doc);
    const b = draftFromDocumentPayload(payload("Two", { sourceSlides: [4] }), doc);
    expect(a.sourcePaths).toEqual([]);
    expect(a.sourceDoc).toEqual({ id: "doc-1", name: "2026 Philanthropy.pptx", slides: [2, 3] });
    const record = (draft: typeof a): DraftRecord => ({
      id: "",
      targetYear: 2027,
      draft,
      sourcePaths: [],
      publishedSlug: null,
      publishedAt: null,
      updatedAt: new Date().toISOString(),
    });
    const groups = groupDraftsBySource([record(a), record(b)]);
    expect(groups).toHaveLength(1);
    expect(groups[0].key).toBe("doc:doc-1");
    expect(groups[0].label).toBe("2026 Philanthropy");
  });

  it("carry a 'no status' row through unchanged", () => {
    const d = draftFromDocumentPayload(payload("One", { methods: [row("m")] }), { id: "d", name: "x.pptx" });
    expect(d.methods[0].status).toBe("none");
  });
});

// ---------- splitting a part that timed out ----------

/** Small seeded random numbers so the "random" tests are repeatable. */
function rng(seed: number) {
  let t = seed;
  return () => {
    t = (t + 0x6d2b79f5) | 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function leaves(c: DocumentChunk, depth = 0): DocumentChunk[] {
  expect(depth).toBeLessThan(40); // splitting must always end
  const halves = splitChunk(c);
  return halves ? halves.flatMap((h) => leaves(h, depth + 1)) : [c];
}

const SYNTHETIC = /^(=== SLIDE \d+ \(continued\) ===|\[TABLE\] \(continued\))$/;

function textOfDeck(random: () => number, slides: number): { chunk: DocumentChunk; lines: string[] } {
  const parts: string[] = [];
  const nums: number[] = [];
  for (let n = 1; n <= slides; n += 1) {
    nums.push(n);
    const body = [`=== SLIDE ${n} ===`, `Title ${n} ${"t".repeat(Math.floor(random() * 40))}`];
    if (random() < 0.7) {
      body.push("[TABLE]");
      const rows = 2 + Math.floor(random() * 8);
      for (let r = 0; r < rows; r += 1) body.push(`row ${n}.${r} | ${"w".repeat(Math.floor(random() * 60))} | owner${r}`);
      body.push("[/TABLE]");
    }
    body.push(`note ${n} ${"n".repeat(Math.floor(random() * 120))}`);
    parts.push(body.join("\n"));
  }
  const text = parts.join("\n\n");
  return { chunk: { index: 0, total: 1, slideNumbers: nums, text }, lines: text.split("\n") };
}

describe("splitChunk", () => {
  it("never loses, repeats or reorders a line, however often it is split", () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const random = rng(seed);
      const { chunk, lines } = textOfDeck(random, 1 + Math.floor(random() * 3));
      const pieces = leaves(chunk);
      const isMarker = (l: string) => l === "[TABLE]" || l === "[/TABLE]" || SYNTHETIC.test(l);
      const content = (ls: string[]) => ls.filter((l) => l !== "" && !isMarker(l));
      // every original line of content, once each, in the original order
      expect(content(pieces.flatMap((p) => p.text.split("\n")))).toEqual(content(lines));
      // and each piece keeps its table tags balanced, so the model never sees a broken table
      for (const p of pieces) {
        const ls = p.text.split("\n");
        const opens = ls.filter((l) => l === "[TABLE]" || l === "[TABLE] (continued)").length;
        expect(ls.filter((l) => l === "[/TABLE]").length).toBe(opens);
      }
    }
  });

  it("gives every slide to exactly the pieces that hold its text", () => {
    const random = rng(7);
    const { chunk } = textOfDeck(random, 4);
    const pieces = leaves(chunk);
    expect([...new Set(pieces.flatMap((p) => p.slideNumbers))].sort()).toEqual([1, 2, 3, 4]);
    for (const p of pieces) {
      const mentioned = [...p.text.matchAll(/=== SLIDE (\d+)/g)].map((m) => Number(m[1]));
      for (const n of mentioned) expect(p.slideNumbers).toContain(n);
    }
  });

  it("splits between slides first, so a slide is not cut when it does not have to be", () => {
    const [a, b] = splitChunk({
      index: 2,
      total: 5,
      slideNumbers: [3, 4],
      text: `=== SLIDE 3 ===\n${"x".repeat(500)}\n\n=== SLIDE 4 ===\n${"y".repeat(500)}`,
    })!;
    expect(a.slideNumbers).toEqual([3]);
    expect(b.slideNumbers).toEqual([4]);
    expect(a.text).not.toContain("SLIDE 4");
    expect(b.text).not.toContain("xxxx");
    expect(a).toMatchObject({ index: 2, total: 5 });
  });

  it("closes and reopens a table when it has to cut inside one", () => {
    const rows = Array.from({ length: 30 }, (_, i) => `r${i} | ${"c".repeat(30)}`);
    const [a, b] = splitChunk({
      index: 0,
      total: 1,
      slideNumbers: [1],
      text: ["=== SLIDE 1 ===", "[TABLE]", ...rows, "[/TABLE]"].join("\n"),
    })!;
    expect(a.text.trimEnd().endsWith("[/TABLE]")).toBe(true);
    expect(b.text).toContain("[TABLE] (continued)");
    expect(b.text).toContain("=== SLIDE 1 (continued) ===");
  });

  it("cuts one very long line in two without dropping a character, and stops when small", () => {
    const long = "q".repeat(3000);
    const pieces = leaves({ index: 0, total: 1, slideNumbers: [1], text: long });
    const rebuilt = pieces.map((p) => p.text.replace(/^=== SLIDE \d+ \(continued\) ===\n/, "")).join("");
    expect(rebuilt).toBe(long);
    expect(splitChunk({ index: 0, total: 1, slideNumbers: [1], text: "short" })).toBeNull();
  });
});

describe("runChunks splitting on timeout", () => {
  const big = (index: number): DocumentChunk => ({
    index,
    total: 2,
    slideNumbers: [index * 2 + 1, index * 2 + 2],
    text: `=== SLIDE ${index * 2 + 1} ===\n${"a".repeat(300)}\n\n=== SLIDE ${index * 2 + 2} ===\n${"b".repeat(300)}`,
  });
  const answerFor = (c: DocumentChunk) =>
    response(
      c.slideNumbers.map((n) => payload(`T${n}`, { sourceSlides: [n], methods: [row(`m${n}`)] })),
    );

  it("sends two smaller pieces after a timeout and joins their answers in order", async () => {
    const seen: string[] = [];
    const out = await runChunks(
      [big(0)],
      async (c) => {
        seen.push(c.slideNumbers.join("+"));
        if (c.slideNumbers.length > 1) throw new ChunkError("Gemini took too long", { status: 504 });
        return answerFor(c);
      },
      { ...instantRun, split: splitChunk },
    );
    expect(seen).toEqual(["1+2", "1", "2"]);
    expect(out.failures).toEqual([]);
    expect(out.results[0]!.initiatives.map((d) => d.title.text)).toEqual(["T1", "T2"]);
  });

  it("also splits when our own time limit fires", async () => {
    const out = await runChunks(
      [big(0)],
      async (c) => {
        if (c.slideNumbers.length > 1) await new Promise((r) => setTimeout(r, 200));
        return answerFor(c);
      },
      { ...instantRun, attemptTimeoutMs: 20, split: splitChunk },
    );
    expect(out.failures).toEqual([]);
    expect(out.results[0]!.initiatives).toHaveLength(2);
  });

  it("keeps the half that worked and reports only the half that failed, with its own text", async () => {
    const out = await runChunks(
      [big(0)],
      async (c) => {
        if (c.slideNumbers.length > 1 || c.slideNumbers[0] === 2) throw new ChunkError("slow", { status: 504 });
        return answerFor(c);
      },
      { ...instantRun, maxAttempts: 2, split: splitChunk },
    );
    expect(out.results[0]!.initiatives.map((d) => d.title.text)).toEqual(["T1"]);
    expect(out.failures).toHaveLength(1);
    expect(out.failures[0].slideNumbers).toEqual([2]);
    expect(out.failures[0].chunk.text).toContain("bbbb");
    expect(out.failures[0].chunk.text).not.toContain("aaaa");
  });

  it("splits again when a half is still too slow, and gives up only when it cannot be cut further", async () => {
    let calls = 0;
    const out = await runChunks(
      [big(0)],
      async (c) => {
        calls += 1;
        if (c.text.length > 100) throw new ChunkError("slow", { status: 504 });
        return response([]);
      },
      { ...instantRun, maxAttempts: 2, split: splitChunk },
    );
    expect(calls).toBeGreaterThan(3);
    expect(out.failures.every((f) => f.chunk.text.length >= 100)).toBe(true);
  });

  it("does not split for an error that is not about time, and retries as before", async () => {
    let n = 0;
    const splitCalls: number[] = [];
    await runChunks(
      [big(0)],
      async () => {
        n += 1;
        if (n === 1) throw new ChunkError("overloaded", { status: 503 });
        return response([]);
      },
      { ...instantRun, split: (c) => (splitCalls.push(1), splitChunk(c)) },
    );
    expect(n).toBe(2);
    expect(splitCalls).toEqual([]);
  });

  it("reports splitting in the progress and still finishes at 100% of the parts", async () => {
    const seen: RunProgress[] = [];
    await runChunks(
      [big(0), big(1)],
      async (c) => {
        if (c.slideNumbers.length > 1) throw new ChunkError("slow", { status: 504 });
        return answerFor(c);
      },
      { ...instantRun, split: splitChunk, onProgress: (p) => seen.push({ ...p }) },
    );
    expect(seen.some((p) => p.splitting.length > 0)).toBe(true);
    expect(progressMessage("analysing", seen.find((p) => p.splitting.length > 0)!)).toMatch(/smaller pieces/);
    expect(seen.at(-1)).toMatchObject({ total: 2, done: 2, succeeded: 2, splitting: [] });
    const dones = seen.map((p) => p.done);
    expect(dones).toEqual([...dones].sort((a, b) => a - b));
  });
});

// ---------- merge: nothing lost, nothing misplaced ----------

describe("merge keeps every row, in order, in the right initiative", () => {
  it("conserves all rows when initiatives are cut into parts at random places", () => {
    for (let seed = 1; seed <= 80; seed += 1) {
      const random = rng(seed * 31);
      // Build the truth: a few initiatives on consecutive slides, each with unique rows.
      const truth = Array.from({ length: 1 + Math.floor(random() * 4) }, (_, i) => ({
        title: `Initiative ${i + 1}`,
        slide: i + 1,
        methods: Array.from({ length: Math.floor(random() * 7) }, (_, r) => `m${i + 1}.${r}`),
        next: Array.from({ length: Math.floor(random() * 5) }, (_, r) => `n${i + 1}.${r}`),
      }));
      // Cut each initiative into 1–3 consecutive partial drafts, as split parts would return.
      const parts: IntakeDraftPayload[] = [];
      for (const t of truth) {
        const cuts = 1 + Math.floor(random() * 3);
        for (let c = 0; c < cuts; c += 1) {
          const slice = <T,>(xs: T[]) =>
            xs.slice(Math.floor((xs.length * c) / cuts), Math.floor((xs.length * (c + 1)) / cuts));
          parts.push(
            payload(c === 0 || random() < 0.5 ? t.title : "", {
              sourceSlides: [t.slide],
              methods: slice(t.methods).map((m) => row(m, m)),
              nextActions: slice(t.next).map((m) => row(m, m)),
            }),
          );
        }
      }
      // Hand the drafts to the merge in random groups, like separate part answers.
      const groups: IntakeDraftPayload[][] = [];
      for (const p of parts) {
        if (groups.length === 0 || random() < 0.5) groups.push([p]);
        else groups[groups.length - 1].push(p);
      }
      const merged = mergeChunkResults(groups.map((g) => response(g)));

      expect(merged.initiatives.map((d) => d.title.text)).toEqual(truth.map((t) => t.title));
      truth.forEach((t, i) => {
        expect(merged.initiatives[i].methods.map((m) => m.description.text)).toEqual(t.methods);
        expect(merged.initiatives[i].nextActions.map((m) => m.description.text)).toEqual(t.next);
        expect(merged.initiatives[i].sourceSlides).toEqual([t.slide]);
      });
    }
  });

  it("attaches a title-less remainder to the draft before it only when they share a slide", () => {
    const first = payload("A", { sourceSlides: [3], methods: [row("m1")] });
    const orphanSameSlide = payload("", { sourceSlides: [3], methods: [row("m2")] });
    const orphanElsewhere = payload("", { sourceSlides: [9], methods: [row("m3")] });
    expect(continues(first, orphanSameSlide)).toBe(true);
    expect(continues(first, orphanElsewhere)).toBe(false);
    const merged = mergeChunkResults([response([first, orphanSameSlide, orphanElsewhere])]);
    expect(merged.initiatives).toHaveLength(2);
    expect(merged.initiatives[0].methods.map((m) => m.description.text)).toEqual(["m1", "m2"]);
    // the row that could not be attached is still there, as its own draft, not dropped
    expect(merged.initiatives[1].methods.map((m) => m.description.text)).toEqual(["m3"]);
  });

  it("does not join two different initiatives that share a title but sit far apart", () => {
    const merged = mergeChunkResults([
      response([payload("Safety", { sourceSlides: [2] })]),
      response([payload("Safety", { sourceSlides: [8] })]),
    ]);
    expect(merged.initiatives).toHaveLength(2);
  });

  it("drops a row only when every column matches a row already in the first draft", () => {
    const full = (description: string, owner: string, timing = "Q1") => ({
      ...row(description, timing),
      owner: field(owner),
    });
    const a = payload("X", {
      sourceSlides: [1],
      // two identical rows inside one answer are real data and must both stay
      methods: [full("Train", "Ann"), full("Train", "Ann")],
    });
    const b = payload("X", {
      sourceSlides: [1],
      methods: [full("Train", "Ann") /* repeated at the cut */, full("Train", "Bob") /* different owner */],
    });
    const [d] = mergeChunkResults([response([a]), response([b])]).initiatives;
    expect(d.methods.map((m) => `${m.description.text}/${m.owner.text}`)).toEqual([
      "Train/Ann",
      "Train/Ann",
      "Train/Bob",
    ]);
  });

  it("keeps the first title as written when the continuation says (continued)", () => {
    const [d] = mergeChunkResults([
      response([payload("PHIL#1 Teams", { sourceSlides: [2] })]),
      response([payload("PHIL#1 Teams (continued)", { sourceSlides: [3] })]),
    ]).initiatives;
    expect(d.title.text).toBe("PHIL#1 Teams");
  });

  it("carries the 'unplaced' text and uncertain flags through without loss", () => {
    const merged = mergeChunkResults([
      response([payload("X", { sourceSlides: [1], leader: { text: "Ann?", uncertain: ["Ann?"] } })], {
        unplaced: ["left over A"],
      }),
      response([payload("X", { sourceSlides: [1], leader: { text: "Ann?", uncertain: ["Ann?"] } })], {
        unplaced: ["left over B", "left over A"],
      }),
    ]);
    expect(merged.unplaced).toEqual(["left over A", "left over B"]);
    expect(merged.initiatives[0].leader).toEqual({ text: "Ann?", uncertain: ["Ann?"] });
  });
});

describe("a slow deck end to end", () => {
  it("reads a deck whose parts all time out at full size, by splitting, and loses nothing", async () => {
    const slides = Array.from({ length: 4 }, (_, i) => ({
      xml: shape(`PHIL#${i + 1} ${"title ".repeat(30)}`) + table([["Method", "Who"], ...Array.from({ length: 6 }, (_, r) => [`do ${i + 1}.${r} ${"x".repeat(40)}`, `P${r}`])]),
    }));
    const bytes = await buildPptx(slides);
    const file = {
      name: "slow.pptx",
      arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer,
    };
    const result = await readDocument(file, {
      run: instantRun,
      // Anything covering more than one slide is "too slow"; single slides answer.
      call: async (c) => {
        const slidesIn = [...c.text.matchAll(/=== SLIDE (\d+)/g)].map((m) => Number(m[1]));
        if (new Set(slidesIn).size > 1) throw new ChunkError("too slow", { status: 504 });
        return response(
          slidesIn.map((n) => {
            const rows = [...c.text.matchAll(new RegExp(`do ${n}\\.(\\d+) `, "g"))].map((m) => row(`do ${n}.${m[1]}`));
            return payload(`PHIL#${n}`, { sourceSlides: [n], methods: rows });
          }),
        );
      },
    });
    expect(result.failures).toEqual([]);
    expect(result.initiatives.map((d) => d.title.text)).toEqual(["PHIL#1", "PHIL#2", "PHIL#3", "PHIL#4"]);
    for (const d of result.initiatives) expect(d.methods).toHaveLength(6);
  });
});

// ---------- title safety ----------

describe("flagTitlesNotFromOneLine", () => {
  const chunks = [{ text: "=== SLIDE 3 ===\nPHIL#1 \u2013 Reduce food waste\nSupport local food banks with surplus product\nBackground text" }];

  it("leaves a title that is one source line alone, ignoring dash style and spacing", () => {
    const d = payload("PHIL#1 - Reduce   food waste");
    expect(flagTitlesNotFromOneLine([d], chunks)[0].title.uncertain).toEqual([]);
  });

  it("flags a title glued together from two lines, and keeps its wording", () => {
    const glued = "PHIL#1 \u2013 Reduce food waste Support local food banks with surplus product";
    const [out] = flagTitlesNotFromOneLine([payload(glued)], chunks);
    expect(out.title.text).toBe(glued);
    expect(out.title.uncertain).toEqual([glued]);
  });

  it("does not flag twice and ignores drafts with no title", () => {
    const glued = "Reduce food waste Support local";
    const once = flagTitlesNotFromOneLine([payload(glued)], chunks);
    expect(flagTitlesNotFromOneLine(once, chunks)[0].title.uncertain).toEqual([glued]);
    expect(flagTitlesNotFromOneLine([payload("")], chunks)[0].title.uncertain).toEqual([]);
  });
});

describe("document prompt", () => {
  it("says the title is a single line and the Statement is neither title nor background", () => {
    expect(DOCUMENT_PROMPT).toMatch(/single line that names the initiative/);
    expect(DOCUMENT_PROMPT).toMatch(/never add another line or paragraph to the title/i);
    expect(DOCUMENT_PROMPT).toMatch(/Statement line is NOT part of the title or the background/);
  });
});
