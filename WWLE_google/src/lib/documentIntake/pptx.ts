/**
 * Reads the text of a .pptx file in the browser (or Node, for tests): shapes, tables and
 * speaker notes per slide, in slide order. No layout is assumed — the AI step decides
 * what the content means.
 */

import JSZip from "jszip";
import type { DocumentUnit } from "./fileTypes";

export const MAX_DECK_BYTES = 30 * 1024 * 1024;
export const MAX_DECK_SLIDES = 200;
/** An XML part larger than this is ignored (guards against zip bombs). */
const MAX_PART_CHARS = 5_000_000;

export type SlideBlock =
  | { kind: "text"; text: string }
  | { kind: "table"; rows: string[][] };

export interface DeckSlide {
  /** 1-based position in the deck. */
  number: number;
  blocks: SlideBlock[];
  notes: string;
  pictureCount: number;
  /** A rendered picture of the whole page (PDF pages with scans or pictures): data URL. */
  imageDataUrl?: string;
}

export interface DeckContent {
  name: string;
  /** What the numbered pieces are (slides, pages, sections, sheets). Default: slide. */
  unit?: DocumentUnit;
  slides: DeckSlide[];
}

export class DocumentReadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DocumentReadError";
  }
}

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
};

function decodeXml(value: string): string {
  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, body: string) => {
    if (body[0] === "#") {
      const code = body[1].toLowerCase() === "x" ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
    }
    return ENTITIES[body.toLowerCase()] ?? match;
  });
}

/** Text of one `<a:p>` paragraph, with line breaks preserved. */
function paragraphText(paragraphXml: string): string {
  const parts: string[] = [];
  const token = /<a:t(?:\s[^>]*)?>([\s\S]*?)<\/a:t>|<a:br\b[^>]*\/?>|<a:tab\b[^>]*\/?>/g;
  let m: RegExpExecArray | null;
  while ((m = token.exec(paragraphXml))) {
    if (m[1] !== undefined) parts.push(decodeXml(m[1]));
    else parts.push(m[0].startsWith("<a:tab") ? "\t" : "\n");
  }
  return parts.join("").replace(/[ \t]+\n/g, "\n").trim();
}

/** Paragraph texts inside any fragment (a shape body, a table cell, a notes page). */
function paragraphsOf(xml: string): string[] {
  const out: string[] = [];
  const re = /<a:p\b[^>]*>([\s\S]*?)<\/a:p>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml))) {
    const text = paragraphText(m[1]);
    if (text) out.push(text);
  }
  return out;
}

function tableRows(tableXml: string): string[][] {
  const rows: string[][] = [];
  const rowRe = /<a:tr\b[^>]*>([\s\S]*?)<\/a:tr>/g;
  let r: RegExpExecArray | null;
  while ((r = rowRe.exec(tableXml))) {
    const cells: string[] = [];
    const cellRe = /<a:tc\b([^>]*)>([\s\S]*?)<\/a:tc>/g;
    let c: RegExpExecArray | null;
    while ((c = cellRe.exec(r[1]))) {
      // Cells swallowed by a merged neighbour carry hMerge/vMerge and no content of their own.
      cells.push(paragraphsOf(c[2]).join(" / "));
    }
    if (cells.some((cell) => cell.length > 0)) rows.push(cells);
  }
  return rows;
}

/** Reads shapes and tables of one slide in document order. */
export function parseSlideXml(xml: string): { blocks: SlideBlock[]; pictureCount: number } {
  const blocks: SlideBlock[] = [];
  const re = /<p:graphicFrame\b[\s\S]*?<\/p:graphicFrame>|<p:sp\b[\s\S]*?<\/p:sp>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml))) {
    const part = m[0];
    if (part.startsWith("<p:graphicFrame")) {
      const table = /<a:tbl\b[\s\S]*<\/a:tbl>/.exec(part);
      if (table) {
        const rows = tableRows(table[0]);
        if (rows.length > 0) blocks.push({ kind: "table", rows });
      }
      continue;
    }
    // Slide-number / date / footer placeholders are chrome, not content.
    if (/<p:ph\b[^>]*type="(?:sldNum|dt|ftr)"/.test(part)) continue;
    const text = paragraphsOf(part).join("\n");
    if (text) blocks.push({ kind: "text", text });
  }
  const pictureCount = (xml.match(/<p:pic\b/g) ?? []).length;
  return { blocks, pictureCount };
}

function notesText(xml: string): string {
  const texts: string[] = [];
  const re = /<p:sp\b[\s\S]*?<\/p:sp>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml))) {
    if (/<p:ph\b[^>]*type="(?:sldImg|sldNum|hdr|dt|ftr)"/.test(m[0])) continue;
    const text = paragraphsOf(m[0]).join("\n");
    if (text) texts.push(text);
  }
  return texts.join("\n").trim();
}

async function readPart(zip: JSZip, path: string): Promise<string | null> {
  const entry = zip.file(path);
  if (!entry) return null;
  const text = await entry.async("string");
  return text.length > MAX_PART_CHARS ? null : text;
}

/** Slide part paths in presentation order (falls back to numeric file order). */
async function slidePaths(zip: JSZip): Promise<string[]> {
  const all = Object.keys(zip.files)
    .filter((p) => /^ppt\/slides\/slide\d+\.xml$/.test(p))
    .sort((a, b) => parseInt(a.match(/(\d+)\.xml$/)![1], 10) - parseInt(b.match(/(\d+)\.xml$/)![1], 10));
  const presentation = await readPart(zip, "ppt/presentation.xml");
  const rels = await readPart(zip, "ppt/_rels/presentation.xml.rels");
  if (!presentation || !rels) return all;

  const targets = new Map<string, string>();
  for (const rel of rels.matchAll(/<Relationship\b[^>]*>/g)) {
    const id = /\bId="([^"]+)"/.exec(rel[0])?.[1];
    const target = /\bTarget="([^"]+)"/.exec(rel[0])?.[1];
    if (id && target) targets.set(id, target);
  }
  const ordered: string[] = [];
  for (const id of presentation.matchAll(/<p:sldId\b[^>]*\br:id="([^"]+)"/g)) {
    const target = targets.get(id[1]);
    if (!target) continue;
    const path = target.startsWith("/") ? target.slice(1) : `ppt/${target.replace(/^\.\//, "")}`;
    if (zip.file(path)) ordered.push(path);
  }
  return ordered.length > 0 ? ordered : all;
}

async function notesFor(zip: JSZip, slidePath: string): Promise<string> {
  const file = slidePath.split("/").pop()!;
  const rels = await readPart(zip, `ppt/slides/_rels/${file}.rels`);
  const target = rels && /Target="\.\.\/notesSlides\/([^"]+)"/.exec(rels)?.[1];
  if (!target) return "";
  const xml = await readPart(zip, `ppt/notesSlides/${target}`);
  return xml ? notesText(xml) : "";
}

export async function readPptx(data: ArrayBuffer | Uint8Array, name: string): Promise<DeckContent> {
  const size = data.byteLength;
  if (size === 0) throw new DocumentReadError("This file is empty.");
  if (size > MAX_DECK_BYTES) {
    throw new DocumentReadError(`This file is larger than ${MAX_DECK_BYTES / 1024 / 1024} MB.`);
  }
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(data);
  } catch {
    throw new DocumentReadError("This is not a valid .pptx file. Save it as .pptx and try again.");
  }
  const paths = await slidePaths(zip);
  if (paths.length === 0) {
    throw new DocumentReadError("No slides were found in this file.");
  }
  if (paths.length > MAX_DECK_SLIDES) {
    throw new DocumentReadError(`This deck has more than ${MAX_DECK_SLIDES} slides.`);
  }

  const slides: DeckSlide[] = [];
  for (let i = 0; i < paths.length; i += 1) {
    const xml = await readPart(zip, paths[i]);
    const { blocks, pictureCount } = xml ? parseSlideXml(xml) : { blocks: [], pictureCount: 0 };
    slides.push({ number: i + 1, blocks, notes: await notesFor(zip, paths[i]), pictureCount });
  }
  return { name, unit: "slide", slides };
}
