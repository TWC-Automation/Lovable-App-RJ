/**
 * Prompt + response contract for the admin "Initiative Builder" intake endpoint.
 * Kept in its own module so the wording and the parser are unit-testable.
 */

import { z } from "zod";

export const ILLEGIBLE_MARKER = "[illegible]";

const STATUS_VALUES = ["complete", "on_track", "at_risk", "stopped"] as const;
/** Rows may also have no status at all (shown blank). */
const ROW_STATUS_VALUES = [...STATUS_VALUES, "none"] as const;

/** Pillar ids accepted from the model; mirrors CATEGORIES in initiatives/model.ts. */
export const INTAKE_CATEGORY_IDS = [
  "safety",
  "people",
  "customers",
  "improvement",
  "philanthropy",
] as const;

export const INTAKE_PROMPT = [
  "You are transcribing photographed planning sheets for a corporate initiative tracker.",
  "The images may contain handwriting, printed text, whiteboard notes, or a mix.",
  "Transcribe what is written. Never invent content that is not on the page.",
  "",
  'For every text value, return an object of the form {"text":"...","uncertain":["..."]}.',
  '"text" is your best transcription. "uncertain" lists the exact substrings of "text" you are',
  "not confident about, so a human can verify them. Leave it as an empty array when you are certain.",
  `If a stretch of writing is completely unreadable, put ${ILLEGIBLE_MARKER} in the text at that`,
  `position and include ${ILLEGIBLE_MARKER} in "uncertain". Do not guess names, dates or numbers`,
  'silently — a guessed value must always appear in "uncertain".',
  "",
  "One image may describe one initiative, several images may describe one initiative, and a single",
  "image may list several initiatives. Return every distinct initiative you can identify.",
  "",
  "Fields per initiative:",
  "- sourceImages: array of zero-based image indices that actually contain this initiative. Do not attach unrelated pictures.",
  "- title: the full text of the Major Initiative column, word for word. Never shorten, summarize or split it.",
  '- category: one of "safety", "people", "customers", "improvement", "philanthropy". Use "" if unclear.',
  '- subgroup: e.g. "Operations", "Commercial", "Growth — Branded", "Growth — Non-Branded", or "".',
  "- leader: the person accountable (the Major Initiative Leader column), or empty text.",
  "- background: why this work exists, as written on the page.",
  "- pillarGoal: the Pillar Goal Statement written in the header block, if present.",
  "- pillarKpis: the Pillar KPIs written in the header block, if present.",
  "- pillarKpiBox: the rectangle around the Pillar KPIs box (including any charts drawn in it), as",
  '  {"image":0,"x":0,"y":0,"w":0,"h":0} where image is the 0-based index of the image it appears in',
  "  and x, y, w, h are fractions (0 to 1) of that image's width and height from the top-left corner.",
  "  Use null when there is no Pillar KPIs box.",
  "- methods: array of rows. Each row has description (the Method column), controlItem",
  "  (Method Control Item), owner (Method Leader), timing (Method Timing), supportingMembers",
  "  (Supporting Team Members) and status.",
  "  Ignore the Sign Offs column entirely — it holds handwritten signatures. Never return it.",
  "- nextActions: array of rows with the same shape; leave the template-only columns empty when the",
  "  page does not list them.",
  '- status must be one of "complete", "on_track", "at_risk", "stopped"; use "on_track" when the page',
  '  does not say. timing may be a date or a phrase such as "Q3" exactly as written.',
  "",
  "Never return a goal field: initiative goals are written later by the initiative leader.",
  "Respond with JSON only, no prose and no code fences, in the form:",
  '{"initiatives":[{"sourceImages":[0],"title":{"text":"","uncertain":[]},"category":"","subgroup":"",',
  '"leader":{"text":"","uncertain":[]},"background":{"text":"","uncertain":[]},',
  '"pillarGoal":{"text":"","uncertain":[]},',
  '"pillarKpis":{"text":"","uncertain":[]},"pillarKpiBox":null,"methods":[{"description":{"text":"","uncertain":[]},',
  '"controlItem":{"text":"","uncertain":[]},"owner":{"text":"","uncertain":[]},',
  '"timing":{"text":"","uncertain":[]},"supportingMembers":{"text":"","uncertain":[]},',
  '"status":"on_track"}],',
  '"nextActions":[{"description":{"text":"","uncertain":[]},"owner":{"text":"","uncertain":[]},',
  '"timing":{"text":"","uncertain":[]},"status":"on_track"}]}]}',
  'If no initiative can be read at all, respond with {"initiatives":[]}.',
].join("\n");

const fieldSchema = z
  .object({
    text: z.string().default(""),
    uncertain: z.array(z.string()).default([]),
  })
  .transform((f) => ({
    text: f.text.trim().slice(0, 8000),
    uncertain: Array.from(new Set(f.uncertain.map((u) => u.trim()).filter(Boolean))).slice(0, 40),
  }));

const emptyField = { text: "", uncertain: [] };

const rowSchema = z.object({
  description: fieldSchema,
  owner: fieldSchema.optional().default(emptyField),
  timing: fieldSchema.optional().default(emptyField),
  controlItem: fieldSchema.optional().default(emptyField),
  supportingMembers: fieldSchema.optional().default(emptyField),
  signOffs: fieldSchema.optional().default(emptyField),
  status: z.enum(ROW_STATUS_VALUES).optional().default("on_track"),
});

const unit = z.coerce
  .number()
  .catch(0)
  .transform((n) => Math.min(1, Math.max(0, n)));

/** AI-detected Pillar KPI rectangle, in 0–1 fractions of the source image. */
export const kpiBoxSchema = z
  .object({
    image: z.coerce.number().int().min(0).catch(0),
    x: unit,
    y: unit,
    w: unit,
    h: unit,
  })
  .transform((b) => ({ ...b, w: Math.min(b.w, 1 - b.x), h: Math.min(b.h, 1 - b.y) }))
  .nullable()
  .catch(null)
  .transform((b) => (b && b.w >= 0.02 && b.h >= 0.02 ? b : null));

const draftSchema = z.object({
  sourceImages: z.array(z.number().int().min(0).max(19)).max(20).optional(),
  /** Document reads: the 1-based slide numbers this initiative came from. */
  sourceSlides: z.array(z.number().int().min(1).max(1000)).max(100).optional(),
  title: fieldSchema,
  category: z.string().trim().default(""),
  subgroup: z.string().trim().default(""),
  leader: fieldSchema.optional().default(emptyField),
  background: fieldSchema.optional().default(emptyField),
  goal: fieldSchema.optional().default(emptyField),
  pillarGoal: fieldSchema.optional().default(emptyField),
  pillarKpis: fieldSchema.optional().default(emptyField),
  pillarKpiBox: kpiBoxSchema.optional().default(null),
  methods: z.array(rowSchema).max(50).optional().default([]),
  nextActions: z.array(rowSchema).max(50).optional().default([]),
});

export const intakeResponseSchema = z.object({
  initiatives: z.array(draftSchema).max(20),
});

export type IntakeField = { text: string; uncertain: string[] };
export type IntakeRow = z.infer<typeof rowSchema>;
export type IntakeDraftPayload = z.infer<typeof draftSchema>;
export type IntakeResponse = z.infer<typeof intakeResponseSchema>;

/**
 * Parses the model's text output into drafts, tolerating code fences and prose
 * around the JSON. Returns null when nothing usable can be read — callers must
 * surface an error rather than publish a partial draft.
 */
export function parseIntakeResponse(content: string): IntakeResponse | null {
  const parsed = parseJsonWith(content, intakeResponseSchema);
  return parsed ? { initiatives: cleanCategories(parsed.initiatives) } : null;
}

/** A category the app does not know about is dropped rather than trusted. */
function cleanCategories<T extends { category: string }>(initiatives: T[]): T[] {
  return initiatives.map((d) => ({
    ...d,
    category: (INTAKE_CATEGORY_IDS as readonly string[]).includes(d.category) ? d.category : "",
  }));
}

function parseJsonWith<S extends z.ZodTypeAny>(content: string, schema: S): z.infer<S> | null {
  const trimmed = content.trim();
  const candidates: string[] = [];
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenced) candidates.push(fenced[1]);
  const braced = trimmed.match(/\{[\s\S]*\}/);
  if (braced) candidates.push(braced[0]);
  candidates.push(trimmed);

  for (const candidate of candidates) {
    try {
      const parsed = schema.safeParse(JSON.parse(candidate));
      if (parsed.success) return parsed.data;
    } catch {
      // try the next candidate
    }
  }
  return null;
}

/** Added when the page is also sent as a picture (scanned PDFs, pages with pictures or charts). */
export const DOCUMENT_IMAGE_NOTE = [
  "One or more pictures are attached: each is a rendered image of a whole page whose number is in the",
  "text headings. The text below is what the file contains as real text; the picture shows everything",
  "on the page, including scanned or handwritten writing, tables, charts and pictures.",
  "Use both together. Where the text is missing or incomplete, read the picture. Where both show the",
  "same thing, list it once. Copy wording exactly as printed or written; mark anything hard to read",
  "as uncertain rather than guessing.",
].join("\n");

export const DOCUMENT_PROMPT = [
  "You are reading the text of part of a document (a PowerPoint deck, PDF, Word file or Excel workbook) for a corporate initiative tracker.",
  "The text is marked with '=== SLIDE n ===' headings; tables appear between [TABLE] and [/TABLE]",
  "with one row per line and cells separated by ' | '. The numbered headings are slides of a deck,",
  "pages of a PDF, sections of a Word file or sheets of a workbook (a sheet's name is on a",
  "'[Sheet: name]' line). In a PDF, ' | ' between words on a line marks a gap that is usually a column.",
  "Do not assume any fixed layout: a file may have one initiative per slide, one initiative over",
  "several slides, several initiatives on one slide, or slides with no initiative at all (cover,",
  "agenda, thank-you). Work out which initiatives are present from the content.",
  "Use only what is written. Never invent content. Copy wording exactly.",
  "Text in angle brackets or square brackets such as <Type Method Here>, <insert if applicable> or",
  "[Last Name] is an unfilled template placeholder, not content: treat that field as empty. A slide",
  "whose title is only a placeholder has no initiative yet; list it in skippedSlides.",
  "Instructions to the person filling in the template (for example 'Status icons to copy/ paste:',",
  "'Xx', 'Type or Insert Image Here') are not content: ignore them and never list them in unplaced.",
  "When a slide has two tables with the same columns, the first is Methods and the second is",
  "Next Actions, even if the second is not labelled. Use any heading or label near a table when there is one.",
  "",
  'For every text value return {"text":"...","uncertain":["..."]}. "uncertain" lists exact substrings',
  "of \"text\" you are unsure belong in that field; leave it as an empty array when you are sure.",
  "",
  "Fields per initiative:",
  "- sourceSlides: array of the slide numbers (from the headings) this initiative was read from.",
  "- title: only the single line that names the initiative, for example 'PHIL#1 – Reduce food waste'.",
  "  Copy it word for word. Never add another line or paragraph to the title, in particular not the",
  "  Statement line that sits under it, and never shorten or summarize it.",
  '- category: one of "safety", "people", "customers", "improvement", "philanthropy". Use "" if unclear.',
  '- subgroup: e.g. "Operations", "Commercial", or "".',
  "- leader: the person accountable for the initiative, or empty text.",
  "- background: why this work exists, taken from the Background text only.",
  "  A separate Statement line is NOT part of the title or the background: list it in unplaced.",
  "- pillarGoal: the pillar goal statement if the slide has one (a 'Goal' header), else empty.",
  "- pillarKpis: the pillar KPIs if present, else empty.",
  "- pillarKpiBox: always null.",
  "- methods: rows of the Methods table. Each row has description (the Method), controlItem,",
  "  owner (Who / Method Leader), timing, supportingMembers and status. Leave unused fields empty.",
  "- nextActions: rows of the Next Actions table with the same shape.",
  '- status is one of "complete", "on_track", "at_risk", "stopped" only when the text states it',
  '  (for example the words On Track or At Risk). Otherwise use "none". Never guess a status.',
  "  timing is copied exactly as written (a date, or a phrase such as Q3).",
  "",
  "Never return a goal field. Ignore any sign-off or signature columns.",
  "",
  "Also return:",
  "- skippedSlides: slide numbers that have no initiative content (cover, agenda, closing slides).",
  "- unplaced: short quotes of any meaningful text you could not place into a field, so a person",
  "  can check it. Use an empty array if everything was placed.",
  "",
  "This is only part of a longer deck. If an initiative looks cut off at the start or end, still",
  "return what is present for it.",
  "Respond with JSON only, no prose and no code fences, in the form:",
  '{"initiatives":[{"sourceSlides":[1],"title":{"text":"","uncertain":[]},"category":"","subgroup":"",',
  '"leader":{"text":"","uncertain":[]},"background":{"text":"","uncertain":[]},',
  '"pillarGoal":{"text":"","uncertain":[]},"pillarKpis":{"text":"","uncertain":[]},"pillarKpiBox":null,',
  '"methods":[{"description":{"text":"","uncertain":[]},"controlItem":{"text":"","uncertain":[]},',
  '"owner":{"text":"","uncertain":[]},"timing":{"text":"","uncertain":[]},',
  '"supportingMembers":{"text":"","uncertain":[]},"status":"none"}],',
  '"nextActions":[{"description":{"text":"","uncertain":[]},"owner":{"text":"","uncertain":[]},',
  '"timing":{"text":"","uncertain":[]},"status":"none"}]}],"skippedSlides":[],"unplaced":[]}',
  'If this part has no initiative, respond with {"initiatives":[],"skippedSlides":[...],"unplaced":[]}.',
].join("\n");

export const documentChunkResponseSchema = z.object({
  initiatives: z.array(draftSchema).max(20),
  skippedSlides: z.array(z.number().int().min(1).max(1000)).max(1000).optional().default([]),
  unplaced: z
    .array(z.string().trim().max(500))
    .max(50)
    .optional()
    .default([]),
});

export type DocumentChunkResponse = z.infer<typeof documentChunkResponseSchema>;

/** Parses one chunk's model output; null when nothing usable can be read. */
export function parseDocumentChunkResponse(content: string): DocumentChunkResponse | null {
  const parsed = parseJsonWith(content, documentChunkResponseSchema);
  return parsed ? { ...parsed, initiatives: cleanCategories(parsed.initiatives) } : null;
}
