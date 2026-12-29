/**
 * Reads a PDF in the browser: one numbered piece per page. Real text is extracted with its
 * lines and columns rebuilt from the positions. Any page that is a scan (little or no text) or
 * carries a sizeable picture is also rendered to an image, so the AI can read what the text
 * layer does not hold (scanned or handwritten pages, charts, pictures with writing in them).
 */

import { MAX_DOCUMENT_BYTES } from "./fileTypes";
import { DocumentReadError, type DeckContent, type DeckSlide } from "./pptx";

export const MAX_PDF_PAGES = 200;
/** Pages with fewer characters of real text than this are treated as scans / picture pages. */
export const MIN_TEXT_CHARS = 150;
/** A picture counts as sizeable when both sides are at least this many pixels. */
const MIN_IMAGE_SIDE = 150;
/** Most pages that may be sent as pictures in one file. */
export const MAX_PICTURE_PAGES = 60;
/** Longest side of a rendered page picture, in pixels. */
const RENDER_LONG_SIDE = 1600;
const JPEG_QUALITY = 0.8;

/** Renders one page to a `data:image/jpeg;base64,…` string. Browsers only. */
export type PageRenderer = (page: {
  getViewport(options: { scale: number }): { width: number; height: number };
  render(options: Record<string, unknown>): { promise: Promise<void> };
}) => Promise<string>;

export const renderPageInBrowser: PageRenderer | null =
  typeof document === "undefined"
    ? null
    : async (page) => {
        const base = page.getViewport({ scale: 1 });
        const scale = Math.min(3, RENDER_LONG_SIDE / Math.max(base.width, base.height));
        const viewport = page.getViewport({ scale });
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.floor(viewport.width));
        canvas.height = Math.max(1, Math.floor(viewport.height));
        const context = canvas.getContext("2d");
        if (!context) throw new DocumentReadError("This browser cannot draw PDF pages.");
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: context, canvas, viewport }).promise;
        const url = canvas.toDataURL("image/jpeg", JPEG_QUALITY);
        canvas.width = 0;
        canvas.height = 0;
        return url;
      };

interface OperatorPage {
  getOperatorList(): Promise<{ fnArray: number[]; argsArray: unknown[][] }>;
  objs: { get(name: string): unknown };
}

/** Number of sizeable pictures drawn on the page (logos and icons are ignored). */
async function sizeablePictures(
  page: OperatorPage,
  ops: { paintImageXObject: number; paintInlineImageXObject: number; paintImageMaskXObject: number },
): Promise<number> {
  let count = 0;
  try {
    const list = await page.getOperatorList();
    list.fnArray.forEach((fn, i) => {
      const args = list.argsArray[i] ?? [];
      let image: { width?: number; height?: number } | undefined;
      if (fn === ops.paintInlineImageXObject) image = args[0] as typeof image;
      else if (fn === ops.paintImageXObject || fn === ops.paintImageMaskXObject) {
        try {
          image = page.objs.get(String(args[0])) as typeof image;
        } catch {
          image = undefined;
        }
      }
      if (image && (image.width ?? 0) >= MIN_IMAGE_SIDE && (image.height ?? 0) >= MIN_IMAGE_SIDE) count += 1;
    });
  } catch {
    return 0;
  }
  return count;
}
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

export async function readPdf(
  data: ArrayBuffer | Uint8Array,
  name: string,
  options: { render?: PageRenderer | null } = {},
): Promise<DeckContent> {
  const render = options.render === undefined ? renderPageInBrowser : options.render;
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
    let anyContent = false;
    let picturePages = 0;
    for (let n = 1; n <= doc.numPages; n += 1) {
      const page = await doc.getPage(n);
      const content = await page.getTextContent();
      const lines = itemsToLines(content.items as PdfTextItem[]);
      const chars = lines.join("").length;
      const pictures = await sizeablePictures(page as unknown as OperatorPage, pdfjs.OPS);

      let imageDataUrl: string | undefined;
      if (chars < MIN_TEXT_CHARS || pictures > 0) {
        picturePages += 1;
        if (picturePages > MAX_PICTURE_PAGES) {
          throw new DocumentReadError(
            `This PDF has more than ${MAX_PICTURE_PAGES} pages that are scans or contain pictures. Split it into smaller files.`,
          );
        }
        if (render) {
          imageDataUrl = await render(page as unknown as Parameters<PageRenderer>[0]);
        } else if (chars === 0) {
          throw new DocumentReadError("This PDF has pages without text, and pictures of pages cannot be made here.");
        }
      }
      if (lines.length > 0 || imageDataUrl) anyContent = true;
      pages.push({
        number: n,
        blocks: lines.length > 0 ? [{ kind: "text", text: lines.join("\n") }] : [],
        notes: "",
        pictureCount: 0,
        ...(imageDataUrl ? { imageDataUrl } : {}),
      });
      page.cleanup();
    }
    if (!anyContent) {
      throw new DocumentReadError("There is nothing on these pages to read: they are blank.");
    }
    return { name, unit: "page", slides: pages };
  } finally {
    void task.destroy();
  }
}
