import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { planChunks, renderSlide, slideLabel } from "@/lib/documentIntake/chunking";
import { mergeChunkResults, titleKey } from "@/lib/documentIntake/merge";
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
      { index: 1, slideNumbers: [2], message: "still broken", attempts: 3 },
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
  const base: RunProgress = { total: 4, done: 0, succeeded: 0, failed: 0, active: [], retrying: [] };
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

  it("flags a clash instead of silently overwriting a field", () => {
    const merged = mergeChunkResults([
      response([payload("X", { leader: field("Ann") })]),
      response([payload("X", { leader: field("Bob") })]),
    ]);
    expect(merged.initiatives[0].leader.text).toBe("Ann");
    expect(merged.initiatives[0].leader.uncertain).toContain("Ann");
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
      readDocument({ name: "a.docx", arrayBuffer: async () => new ArrayBuffer(4) }, { call }),
    ).rejects.toThrow(/\.pptx/);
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
