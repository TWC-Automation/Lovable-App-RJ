/**
 * Turns an extracted deck into text and splits it into chunks small enough that each
 * AI request finishes well inside the 60 s Firebase Hosting limit.
 *
 * Chunks end on slide boundaries where possible, so an initiative is rarely cut in
 * half. A single slide that is too big for one chunk is split by lines instead.
 */

import type { DeckContent, DeckSlide } from "./pptx";

/** Characters of slide text per request. Output size, not input, drives the time. */
export const CHUNK_CHAR_BUDGET = 9_000;
/** Slides per request, so one request never has to write out too many initiatives. */
export const CHUNK_MAX_SLIDES = 4;

export interface DocumentChunk {
  /** 0-based position of the chunk. */
  index: number;
  total: number;
  /** Slides whose content is in this chunk (a split slide appears in several chunks). */
  slideNumbers: number[];
  text: string;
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
  if (slide.pictureCount > 0) {
    lines.push(
      `[${slide.pictureCount} picture${slide.pictureCount === 1 ? "" : "s"} on this slide, not readable here]`,
    );
  }
  return lines.join("\n");
}

const hasContent = (slide: DeckSlide): boolean => slide.blocks.length > 0 || slide.notes.length > 0;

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
  const groups: { slideNumbers: number[]; text: string }[] = [];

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
        groups.push({ slideNumbers: [slide.number], text: i === 0 ? piece : `${header}\n${piece}` }),
      );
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
    chunks: groups.map((g, index) => ({ index, total, slideNumbers: g.slideNumbers, text: g.text })),
  };
}

/** "slides 3–5" / "slide 7" label for messages. */
export function slideLabel(slideNumbers: number[]): string {
  const unique = [...new Set(slideNumbers)].sort((a, b) => a - b);
  if (unique.length === 0) return "";
  if (unique.length === 1) return `slide ${unique[0]}`;
  return `slides ${unique[0]}–${unique[unique.length - 1]}`;
}
