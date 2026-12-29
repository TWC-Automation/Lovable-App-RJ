/**
 * Reads the text of a PDF in the browser: one numbered piece per page, lines rebuilt from the
 * positions of the text. A PDF with no selectable text (a scan) cannot be read this way; the
 * error says so and points to uploading photos instead.
 */

import { MAX_DOCUMENT_BYTES } from "./fileTypes";
import { DocumentReadError, type DeckContent, type DeckSlide } from "./pptx";

export const MAX_PDF_PAGES = 200;
/** Items on one line further apart than this (in PDF units) are shown as separate columns. */
const COLUMN_GAP = 18;

interface PdfTextItem {
  str: string;
  transform: number[];
  width: number;
  hasEOL?: boolean;
}

/** Rebuilds lines from positioned text: same baseline = same line, big gaps = columns. */
export function itemsToLines(items: PdfTextItem[]): string[] {
  const placed = items
    .filter((i) => typeof i.str === "string" && i.str.trim().length > 0 && Array.isArray(i.transform))
    .map((i) => ({ text: i.str, x: i.transform[4], y: i.transform[5], w: i.width ?? 0 }));
  // Top of the page first (larger y first), then left to right.
  placed.sort((a, b) => (Math.abs(a.y - b.y) > 3 ? b.y - a.y : a.x - b.x));

  const lines: { y: number; parts: { text: string; x: number; w: number }[] }[] = [];
  for (const item of placed) {
    const line = lines.find((l) => Math.abs(l.y - item.y) <= 3);
    if (line) line.parts.push({ text: item.text, x: item.x, w: item.w });
    else lines.push({ y: item.y, parts: [{ text: item.text, x: item.x, w: item.w }] });
  }
  lines.sort((a, b) => b.y - a.y);

  return lines
    .map((line) => {
      line.parts.sort((a, b) => a.x - b.x);
      let out = "";
      let prevEnd: number | null = null;
      for (const part of line.parts) {
        if (prevEnd === null) out = part.text.trim();
        else {
          const gap = part.x - prevEnd;
          out += gap > COLUMN_GAP ? ` | ${part.text.trim()}` : gap > 0.5 ? ` ${part.text.trim()}` : part.text;
        }
        prevEnd = part.x + part.w;
      }
      return out.replace(/\s+/g, " ").trim();
    })
    .filter((l) => l.length > 0);
}

async function loadPdfjs() {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const worker = await import("pdfjs-dist/legacy/build/pdf.worker.min.mjs?url");
  if (!pdfjs.GlobalWorkerOptions.workerSrc) pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  return pdfjs;
}

export async function readPdf(data: ArrayBuffer | Uint8Array, name: string): Promise<DeckContent> {
  if (data.byteLength === 0) throw new DocumentReadError("This file is empty.");
  if (data.byteLength > MAX_DOCUMENT_BYTES) {
    throw new DocumentReadError(`This file is larger than ${MAX_DOCUMENT_BYTES / 1024 / 1024} MB.`);
  }
  const pdfjs = await loadPdfjs();
  // pdf.js takes ownership of the bytes it is given, so hand it a copy.
  const bytes = new Uint8Array(data instanceof Uint8Array ? data : new Uint8Array(data)).slice();
  const task = pdfjs.getDocument({ data: bytes });
  let doc;
  try {
    doc = await task.promise;
  } catch (error) {
    const reason = error instanceof Error ? error.name : "";
    if (reason === "PasswordException") {
      throw new DocumentReadError("This PDF is password protected. Remove the password and try again.");
    }
    throw new DocumentReadError("This is not a valid PDF file.");
  }
  try {
    if (doc.numPages > MAX_PDF_PAGES) {
      throw new DocumentReadError(`This PDF has more than ${MAX_PDF_PAGES} pages.`);
    }
    const pages: DeckSlide[] = [];
    let anyText = false;
    for (let n = 1; n <= doc.numPages; n += 1) {
      const page = await doc.getPage(n);
      const content = await page.getTextContent();
      const lines = itemsToLines(content.items as PdfTextItem[]);
      if (lines.length > 0) anyText = true;
      pages.push({
        number: n,
        blocks: lines.length > 0 ? [{ kind: "text", text: lines.join("\n") }] : [],
        notes: "",
        pictureCount: 0,
      });
      page.cleanup();
    }
    if (!anyText) {
      throw new DocumentReadError(
        "This PDF has no selectable text (it looks like a scan). Take photos or screenshots of its pages and upload those as images instead.",
      );
    }
    return { name, unit: "page", slides: pages };
  } finally {
    void task.destroy();
  }
}
