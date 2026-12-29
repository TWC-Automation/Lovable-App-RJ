/**
 * Reads the text of a .docx file: paragraphs and tables in document order. Word has no fixed
 * pages, so the file is cut into "sections" at page breaks and top-level headings (and, for a
 * long unbroken text, every so many blocks) so a part of the file can be named and retried.
 */

import JSZip from "jszip";
import { MAX_DOCUMENT_BYTES } from "./fileTypes";
import { DocumentReadError, type DeckContent, type DeckSlide, type SlideBlock } from "./pptx";

const MAX_PART_CHARS = 20_000_000;
const MAX_SECTIONS = 200;
/** A section with this many blocks is closed so one number never covers a huge stretch. */
const MAX_BLOCKS_PER_SECTION = 60;

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

function decodeXml(value: string): string {
  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, body: string) => {
    if (body[0] === "#") {
      const code = body[1].toLowerCase() === "x" ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
    }
    return ENTITIES[body.toLowerCase()] ?? match;
  });
}

/** Text of one `<w:p>`, with tabs and line breaks kept. Deleted (tracked) text is left out. */
export function paragraphText(xml: string): string {
  const cleaned = xml.replace(/<w:del\b[\s\S]*?<\/w:del>/g, "");
  const parts: string[] = [];
  const token = /<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>|<w:tab\b[^>]*\/?>|<w:br\b(?![^>]*w:type="page")[^>]*\/?>|<w:cr\b[^>]*\/?>/g;
  let m: RegExpExecArray | null;
  while ((m = token.exec(cleaned))) {
    if (m[1] !== undefined) parts.push(decodeXml(m[1]));
    else if (m[0].startsWith("<w:tab")) parts.push("\t");
    else parts.push("\n");
  }
  return parts.join("").replace(/[ \t]+\n/g, "\n").trim();
}

const isPageBreak = (paragraphXml: string): boolean =>
  /<w:br\b[^>]*w:type="page"/.test(paragraphXml) || /<w:pageBreakBefore\b(?![^>]*w:val="(?:0|false)")/.test(paragraphXml);

const isTopHeading = (paragraphXml: string): boolean =>
  /<w:pStyle\b[^>]*w:val="(?:Heading1|Title|heading1|1)"/i.test(paragraphXml);

/** Cells of one row, each cell's paragraphs joined with a space. */
function tableRows(tableXml: string): string[][] {
  const rows: string[][] = [];
  for (const row of tableXml.matchAll(/<w:tr\b[\s\S]*?<\/w:tr>/g)) {
    const cells: string[] = [];
    for (const cell of row[0].matchAll(/<w:tc\b[\s\S]*?<\/w:tc>/g)) {
      const texts = [...cell[0].matchAll(/<w:p\b[\s\S]*?<\/w:p>/g)]
        .map((p) => paragraphText(p[0]).replace(/\s*\n\s*/g, " "))
        .filter(Boolean);
      cells.push(texts.join(" "));
    }
    if (cells.some((c) => c.length > 0)) rows.push(cells);
  }
  return rows;
}

/** The body as a list of ordered pieces: paragraphs, tables and page breaks. */
export function parseBody(xml: string): { blocks: (SlideBlock | "break" | { heading: string })[] } {
  const body = /<w:body\b[^>]*>([\s\S]*)<\/w:body>/.exec(xml)?.[1] ?? xml;
  const out: (SlideBlock | "break" | { heading: string })[] = [];
  // Top-level tables first, so their inner paragraphs are not read twice.
  const token = /<w:tbl\b[\s\S]*?<\/w:tbl>|<w:p\b[\s\S]*?<\/w:p>|<w:p\b[^>]*\/>/g;
  let m: RegExpExecArray | null;
  while ((m = token.exec(body))) {
    const piece = m[0];
    if (piece.startsWith("<w:tbl")) {
      // A nested table ends the lazy match early; extend to the matching close tag.
      let depth = (piece.match(/<w:tbl\b/g) ?? []).length - (piece.match(/<\/w:tbl>/g) ?? []).length;
      let full = piece;
      while (depth > 0) {
        const rest = body.slice(m.index + full.length);
        const next = /<w:tbl\b[\s\S]*?<\/w:tbl>|<\/w:tbl>/.exec(rest);
        if (!next) break;
        full += rest.slice(0, next.index + next[0].length);
        depth += next[0].startsWith("</") ? -1 : (next[0].match(/<w:tbl\b/g) ?? []).length - (next[0].match(/<\/w:tbl>/g) ?? []).length;
      }
      token.lastIndex = m.index + full.length;
      const rows = tableRows(full);
      if (rows.length > 0) out.push({ kind: "table", rows });
      continue;
    }
    const text = paragraphText(piece);
    if (isPageBreak(piece)) out.push("break");
    if (text) {
      if (isTopHeading(piece)) out.push({ heading: text });
      else out.push({ kind: "text", text });
    }
  }
  return { blocks: out };
}

async function readPart(zip: JSZip, path: string): Promise<string | null> {
  const entry = zip.file(path);
  if (!entry) return null;
  const text = await entry.async("string");
  return text.length > MAX_PART_CHARS ? null : text;
}

export async function readDocx(data: ArrayBuffer | Uint8Array, name: string): Promise<DeckContent> {
  if (data.byteLength === 0) throw new DocumentReadError("This file is empty.");
  if (data.byteLength > MAX_DOCUMENT_BYTES) {
    throw new DocumentReadError(`This file is larger than ${MAX_DOCUMENT_BYTES / 1024 / 1024} MB.`);
  }
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(data);
  } catch {
    throw new DocumentReadError("This is not a valid .docx file. Save it as .docx and try again.");
  }
  const xml = await readPart(zip, "word/document.xml");
  if (!xml) throw new DocumentReadError("This is not a valid .docx file. Save it as .docx and try again.");

  const { blocks } = parseBody(xml);
  const sections: DeckSlide[] = [];
  let current: SlideBlock[] = [];
  const close = () => {
    if (current.length > 0) {
      sections.push({ number: sections.length + 1, blocks: current, notes: "", pictureCount: 0 });
    }
    current = [];
  };
  for (const block of blocks) {
    if (block === "break") {
      close();
    } else if ("heading" in block) {
      close();
      current.push({ kind: "text", text: block.heading });
    } else {
      if (current.length >= MAX_BLOCKS_PER_SECTION) close();
      current.push(block);
    }
  }
  close();

  if (sections.length === 0) throw new DocumentReadError("There is no text in this file to read.");
  if (sections.length > MAX_SECTIONS) {
    throw new DocumentReadError(`This document is too long to read at once (more than ${MAX_SECTIONS} sections).`);
  }
  return { name, unit: "section", slides: sections };
}
