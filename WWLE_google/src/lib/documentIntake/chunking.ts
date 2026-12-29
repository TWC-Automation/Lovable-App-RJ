/**
 * Turns an extracted deck into text and splits it into chunks small enough that each
 * AI request finishes well inside the 60 s Firebase Hosting limit.
 *
 * Chunks end on slide boundaries where possible, so an initiative is rarely cut in
 * half. A single slide that is too big for one chunk is split by lines instead.
 */

import type { DocumentUnit } from "./fileTypes";
import type { DeckContent, DeckSlide } from "./pptx";

/** Characters of slide text per request. Output size, not input, drives the time. */
export const CHUNK_CHAR_BUDGET = 6_000;
/** Slides per request, so one request never has to write out too many initiatives. */
export const CHUNK_MAX_SLIDES = 2;

export interface DocumentChunk {
  /** 0-based position of the chunk. */
  index: number;
  total: number;
  /** Slides whose content is in this chunk (a split slide appears in several chunks). */
  slideNumbers: number[];
  text: string;
  /** Rendered pictures of pages (PDF scans / pages with pictures) sent with the text. */
  images?: PageImage[];
}

export interface PageImage {
  page: number;
  /** `data:image/jpeg;base64,…` */
  dataUrl: string;
}

export interface ChunkPlan {
  chunks: DocumentChunk[];
  /** Slides with no text, tables or notes: nothing to send. */
  emptySlides: number[];
}

/** One slide as plain text for the model. */
export function renderSlide(slide: DeckSlide): string {
  const lines: string[] = [`=== SLIDE ${slide.number} ===`];
  for (const block of slide.blocks) {
    if (block.kind === "text") {
      lines.push(block.text);
    } else {
      lines.push("[TABLE]");
      for (const row of block.rows) lines.push(row.join(" | "));
      lines.push("[/TABLE]");
    }
  }
  if (slide.notes) lines.push(`[SPEAKER NOTES] ${slide.notes}`);
  if (slide.imageDataUrl) {
    lines.push(
      slide.blocks.length === 0
        ? "[This page has no selectable text: read the attached picture of the page]"
        : "[A picture of this whole page is attached: use it for anything the text above misses]",
    );
  }
  if (slide.pictureCount > 0) {
    lines.push(
      `[${slide.pictureCount} picture${slide.pictureCount === 1 ? "" : "s"} on this slide, not readable here]`,
    );
  }
  return lines.join("\n");
}

const hasContent = (slide: DeckSlide): boolean =>
  slide.blocks.length > 0 || slide.notes.length > 0 || Boolean(slide.imageDataUrl);

/** Splits one over-long slide into pieces of at most `budget` characters, on line breaks. */
function splitLongText(text: string, budget: number): string[] {
  const pieces: string[] = [];
  let current: string[] = [];
  let size = 0;
  const flush = () => {
    if (current.length > 0) pieces.push(current.join("\n"));
    current = [];
    size = 0;
  };
  for (const rawLine of text.split("\n")) {
    // A single line longer than the budget is cut hard; nothing is dropped.
    const lines: string[] = [];
    for (let i = 0; i < rawLine.length || i === 0; i += budget) lines.push(rawLine.slice(i, i + budget));
    for (const line of lines) {
      if (size + line.length + 1 > budget) flush();
      current.push(line);
      size += line.length + 1;
    }
  }
  flush();
  return pieces;
}

export function planChunks(
  deck: DeckContent,
  options: { charBudget?: number; maxSlides?: number } = {},
): ChunkPlan {
  const budget = options.charBudget ?? CHUNK_CHAR_BUDGET;
  const maxSlides = options.maxSlides ?? CHUNK_MAX_SLIDES;
  const emptySlides: number[] = [];
  const groups: { slideNumbers: number[]; text: string; images?: PageImage[] }[] = [];
  const imageOf = (slide: DeckSlide): PageImage[] | undefined =>
    slide.imageDataUrl ? [{ page: slide.number, dataUrl: slide.imageDataUrl }] : undefined;

  let current: { slideNumbers: number[]; parts: string[]; size: number } | null = null;
  const close = () => {
    if (current) groups.push({ slideNumbers: current.slideNumbers, text: current.parts.join("\n\n") });
    current = null;
  };

  for (const slide of deck.slides) {
    if (!hasContent(slide)) {
      emptySlides.push(slide.number);
      continue;
    }
    const text = renderSlide(slide);
    if (text.length > budget) {
      // Too big for one request: it gets its own chunks, split by lines.
      close();
      const header = `=== SLIDE ${slide.number} (continued) ===`;
      splitLongText(text, budget).forEach((piece, i) =>
        groups.push({ slideNumbers: [slide.number], text: i === 0 ? piece : `${header}\n${piece}`, images: imageOf(slide) }),
      );
      continue;
    }
    if (slide.imageDataUrl) {
      // A page with a picture is sent on its own, so the request stays small and quick.
      close();
      groups.push({ slideNumbers: [slide.number], text, images: imageOf(slide) });
      continue;
    }
    if (current && (current.size + text.length > budget || current.slideNumbers.length >= maxSlides)) {
      close();
    }
    if (!current) current = { slideNumbers: [], parts: [], size: 0 };
    current.slideNumbers.push(slide.number);
    current.parts.push(text);
    current.size += text.length + 2;
  }
  close();

  const total = groups.length;
  return {
    emptySlides,
    chunks: groups.map((g, index) => ({
      index,
      total,
      slideNumbers: g.slideNumbers,
      text: g.text,
      ...(g.images ? { images: g.images } : {}),
    })),
  };
}

/** "slides 3–5" / "slide 7" label for messages. */
export function slideLabel(slideNumbers: number[], unit: DocumentUnit = "slide"): string {
  const unique = [...new Set(slideNumbers)].sort((a, b) => a - b);
  if (unique.length === 0) return "";
  if (unique.length === 1) return `${unit} ${unique[0]}`;
  return `${unit}s ${unique[0]}–${unique[unique.length - 1]}`;
}

/** A part shorter than this is not split further. */
export const MIN_SPLIT_CHARS = 400;

const SLIDE_HEADING = /^=== SLIDE (\d+)(?: \(continued\))? ===$/;

const slidesIn = (lines: string[]): number[] => [
  ...new Set(lines.flatMap((l) => SLIDE_HEADING.exec(l)?.[1] ?? []).map(Number)),
];

/**
 * Splits one part into two smaller parts without losing or reordering any text: first at a
 * slide boundary, otherwise at a line (preferably not inside a table). Returns null when
 * the part is too small to split. The second half of a split slide gets a "(continued)"
 * heading so the model knows which slide the lines belong to.
 */
export function splitChunk(chunk: DocumentChunk): [DocumentChunk, DocumentChunk] | null {
  const lines = chunk.text.split("\n");
  const make = (text: string, slideNumbers: number[]): DocumentChunk => ({
    index: chunk.index,
    total: chunk.total,
    slideNumbers: slideNumbers.length > 0 ? slideNumbers : chunk.slideNumbers,
    text,
    ...imagesFor(slideNumbers.length > 0 ? slideNumbers : chunk.slideNumbers),
  });
  const imagesFor = (numbers: number[]) => {
    const images = chunk.images?.filter((i) => numbers.includes(i.page));
    return images && images.length > 0 ? { images } : {};
  };

  const headings = lines.flatMap((l, i) => (SLIDE_HEADING.test(l) ? [i] : []));
  if (headings.length > 1) {
    // Split between slides, as close to the middle of the text as possible.
    let best = headings[1];
    const middle = chunk.text.length / 2;
    let consumed = 0;
    const offsets = lines.map((l) => {
      const at = consumed;
      consumed += l.length + 1;
      return at;
    });
    for (const h of headings.slice(1)) if (Math.abs(offsets[h] - middle) < Math.abs(offsets[best] - middle)) best = h;
    const first = lines.slice(0, best);
    const second = lines.slice(best);
    return [make(first.join("\n").replace(/\n+$/, ""), slidesIn(first)), make(second.join("\n"), slidesIn(second))];
  }

  if (chunk.text.length < MIN_SPLIT_CHARS) return null;
  const slide = chunk.slideNumbers[0] ?? 1;
  const header = `=== SLIDE ${slide} (continued) ===`;

  if (lines.length < 3) {
    // One very long line: cut it in the middle.
    const cut = Math.floor(chunk.text.length / 2);
    return [
      make(chunk.text.slice(0, cut), [slide]),
      make(`${header}\n${chunk.text.slice(cut)}`, [slide]),
    ];
  }

  const inTable: boolean[] = [];
  let open = false;
  for (const l of lines) {
    // The opening line is a clean place to cut (before the table); the closing line is inside.
    inTable.push(open);
    if (l === "[TABLE]") open = true;
    if (l === "[/TABLE]") open = false;
  }
  const middle = chunk.text.length / 2;
  let consumed = 0;
  const candidates: { i: number; at: number }[] = [];
  lines.forEach((l, i) => {
    if (i >= 1) candidates.push({ i, at: consumed });
    consumed += l.length + 1;
  });
  const closest = (list: { i: number; at: number }[]) =>
    list.reduce<{ i: number; at: number } | null>(
      (a, c) => (a === null || Math.abs(c.at - middle) < Math.abs(a.at - middle) ? c : a),
      null,
    );
  // Prefer a cut outside a table, but only a balanced one (each side at least a quarter of
  // the text); a lopsided cut would barely shrink the piece and splitting would never end.
  const total = chunk.text.length;
  const balanced = candidates.filter((c) => !inTable[c.i] && c.at >= total * 0.25 && c.at <= total * 0.75);
  const at = closest(balanced)?.i ?? closest(candidates)?.i ?? 1;

  let first = lines.slice(0, at);
  let second = lines.slice(at);
  if (inTable[at] && lines[at] !== "[TABLE]") {
    // Cut inside a table: close it in the first half and reopen it in the second.
    first = [...first, "[/TABLE]"];
    second = ["[TABLE] (continued)", ...second];
  }
  return [make(first.join("\n"), [slide]), make(`${header}\n${second.join("\n")}`, [slide])];
}
