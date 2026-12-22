import type { ReactNode } from "react";

/** One run of text with its inline formatting, produced by {@link parseRichText}. */
export interface TextRun {
  text: string;
  bold: boolean;
  italic: boolean;
  underline: boolean;
}

const TAG_RE = /<\s*(\/?)\s*(strong|b|em|i|u|br)\b[^>]*>/gi;
const SINGLE_TAG_RE = /^<\s*\/?\s*(strong|b|em|i|u|br)\b[^>]*>$/i;
const DROP_BLOCK_RE = /<\s*(script|style)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi;
const LINE_BREAK_RE = /<\s*(?:br\s*\/?|\/\s*(?:p|div|li|tr|h[1-6]))\s*>/gi;
const ANY_TAG_RE = /<[^>]*>/g;

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  "#39": "'",
  nbsp: " ",
};

function decodeEntities(text: string): string {
  return text.replace(/&(#\d+|#x[0-9a-f]+|[a-z]+);/gi, (match, name: string) => {
    const key = name.toLowerCase();
    if (key in ENTITIES) return ENTITIES[key];
    if (key.startsWith("#x")) return String.fromCodePoint(parseInt(key.slice(2), 16));
    if (key.startsWith("#")) return String.fromCodePoint(parseInt(key.slice(1), 10));
    return match;
  });
}

function escapeText(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/**
 * Removes anything that is not one of the allowed inline tags, keeping the text
 * inside dropped wrappers and turning block ends into explicit line breaks.
 */
function preclean(html: string): string {
  return html
    .replace(DROP_BLOCK_RE, "")
    .replace(LINE_BREAK_RE, "\n")
    .replace(ANY_TAG_RE, (tag) => (SINGLE_TAG_RE.test(tag) ? tag : ""));
}

const BOLD_MARKER = "**";

/** Splits legacy `**bold**` markers of a plain run into bold/plain segments. */
function splitLegacyBold(text: string): { text: string; bold: boolean }[] {
  const out: { text: string; bold: boolean }[] = [];
  let cursor = 0;
  let search = 0;
  while (search < text.length) {
    const open = text.indexOf(BOLD_MARKER, search);
    if (open === -1) break;
    const close = text.indexOf(BOLD_MARKER, open + BOLD_MARKER.length);
    if (close === -1) break;
    const inner = text.slice(open + BOLD_MARKER.length, close);
    if (inner.length === 0) {
      search = close + BOLD_MARKER.length;
      continue;
    }
    if (open > cursor) out.push({ text: text.slice(cursor, open), bold: false });
    out.push({ text: inner, bold: true });
    cursor = close + BOLD_MARKER.length;
    search = cursor;
  }
  if (cursor < text.length) out.push({ text: text.slice(cursor), bold: false });
  return out;
}

/**
 * Parses a stored field value into formatted runs. Formatting is stored inline
 * as a restricted set of tags (`<strong>`, `<em>`, `<u>`, `<br>`), which keeps
 * every field a plain string in the database and in the Zod schemas. Legacy
 * `**bold**` markers written by the previous editor are still understood, so
 * older content renders as real bold without a migration.
 */
export function parseRichText(value: string): TextRun[] {
  const source = preclean(value);
  const runs: TextRun[] = [];
  let bold = 0;
  let italic = 0;
  let underline = 0;
  let cursor = 0;

  const pushText = (raw: string) => {
    if (!raw) return;
    const text = decodeEntities(raw);
    if (bold > 0) {
      runs.push({ text, bold: true, italic: italic > 0, underline: underline > 0 });
      return;
    }
    for (const seg of splitLegacyBold(text)) {
      runs.push({
        text: seg.text,
        bold: seg.bold,
        italic: italic > 0,
        underline: underline > 0,
      });
    }
  };

  TAG_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = TAG_RE.exec(source)) !== null) {
    pushText(source.slice(cursor, match.index));
    cursor = match.index + match[0].length;
    const closing = match[1] === "/";
    const tag = match[2].toLowerCase();
    if (tag === "br") {
      runs.push({ text: "\n", bold: bold > 0, italic: italic > 0, underline: underline > 0 });
      continue;
    }
    const delta = closing ? -1 : 1;
    if (tag === "strong" || tag === "b") bold = Math.max(0, bold + delta);
    else if (tag === "em" || tag === "i") italic = Math.max(0, italic + delta);
    else underline = Math.max(0, underline + delta);
  }
  pushText(source.slice(cursor));

  // Merge adjacent runs that share formatting so output stays compact.
  const merged: TextRun[] = [];
  for (const run of runs) {
    if (!run.text) continue;
    const prev = merged[merged.length - 1];
    if (
      prev &&
      prev.bold === run.bold &&
      prev.italic === run.italic &&
      prev.underline === run.underline
    ) {
      prev.text += run.text;
    } else {
      merged.push({ ...run });
    }
  }
  if (merged.length === 0) return [{ text: "", bold: false, italic: false, underline: false }];
  return merged;
}

/** Serializes runs back into the stored, normalized tag form. */
export function serializeRuns(runs: TextRun[]): string {
  return (
    runs
      .map((run) => {
        let html = escapeText(run.text).replace(/\n/g, "<br>");
        if (run.underline) html = `<u>${html}</u>`;
        if (run.italic) html = `<em>${html}</em>`;
        if (run.bold) html = `<strong>${html}</strong>`;
        return html;
      })
      .join("")
      // A trailing break is an artifact of the source markup, never content.
      .replace(/(?:<br>)+$/, "")
  );
}

/**
 * Normalizes arbitrary HTML (typed, pasted from Word/PowerPoint, or a browser)
 * into the stored form: only bold, italic, underline and line breaks survive,
 * everything else is escaped or dropped.
 */
export function sanitizeRichHtml(html: string): string {
  return serializeRuns(parseRichText(html));
}

/** Stored value as browser-ready HTML for a contenteditable field. */
export function richTextToHtml(value: string): string {
  return sanitizeRichHtml(value);
}

/** Plain text for labels, truncation, filenames and summaries. */
export function stripRichText(value: string): string {
  return parseRichText(value)
    .map((r) => r.text)
    .join("");
}

/** True when the value carries any inline formatting. */
export function hasRichFormatting(value: string): boolean {
  return parseRichText(value).some((r) => r.bold || r.italic || r.underline);
}

/** Renders a stored field value with its inline formatting as real styled text. */
export function RichText({ text }: { text: string }): ReactNode {
  const runs = parseRichText(text);
  if (runs.length === 1 && !runs[0].bold && !runs[0].italic && !runs[0].underline) {
    return runs[0].text;
  }
  return (
    <>
      {runs.map((run, i) => {
        let node: ReactNode = run.text;
        if (run.underline) node = <u>{node}</u>;
        if (run.italic) node = <em>{node}</em>;
        if (run.bold) node = <strong className="font-bold">{node}</strong>;
        return <span key={i}>{node}</span>;
      })}
    </>
  );
}
