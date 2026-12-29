/**
 * Client-side draft model for the admin Initiative Builder.
 * Drafts live only in the browser until they are published as initiatives.
 */

import type { RowStatus } from "@/components/status/StatusIcon";
import type { IntakeDraftPayload, IntakeField, IntakeRow } from "@/lib/initiative-intake-prompt";

export interface DraftField {
  text: string;
  /** Substrings the AI flagged as uncertain. */
  uncertain: string[];
  /** Flags the reviewer explicitly accepted as correct. */
  confirmed: string[];
}

export interface DraftRow {
  id: string;
  description: DraftField;
  owner: DraftField;
  timing: DraftField;
  status: RowStatus;
  /** Planning-template columns. */
  controlItem: DraftField;
  supportingMembers: DraftField;
  /** Always blank: sign offs are handwritten signatures, never transcribed. */
  signOffs: DraftField;
}

export interface IntakeDraft {
  id: string;
  /** Storage paths of the images this draft was read from. */
  sourcePaths: string[];
  sourceAttribution?: "exact" | "batch";
  /** Set when the draft was read from a document (e.g. a PowerPoint) instead of photos. */
  sourceDoc?: SourceDoc;
  /** Set when photos and/or several files were read together; one tab per read. */
  readSet?: ReadSet;
  title: DraftField;
  category: string;
  subgroup: string;
  leader: DraftField;
  background: DraftField;
  goal: DraftField;
  /** Pillar-level fields from the template header block. */
  pillarGoal: DraftField;
  pillarKpis: DraftField;
  /** Picture of the Pillar KPI box cut from a source photo; used by template exports. */
  pillarKpiSnip?: KpiSnip | null;
  methods: DraftRow[];
  nextActions: DraftRow[];
}

/** Files that were read together into one output. */
export interface ReadSet {
  id: string;
  label: string;
}

/** The uploaded file a draft was read from. The file itself is not stored. */
export interface SourceDoc {
  /** Shared by every draft from the same upload; groups them into one tab. */
  id: string;
  name: string;
  /** 1-based slide numbers the draft was read from. */
  slides: number[];
}

export interface KpiSnip {
  sourcePath: string;
  /** Fractions (0–1) of the source image. */
  box: { x: number; y: number; w: number; h: number };
  /** True while the box is still the AI's detection. */
  auto: boolean;
}

export type DraftFieldKey =
  "title" | "leader" | "background" | "goal" | "pillarGoal" | "pillarKpis";
export type DraftRowKey = "description" | "owner" | "timing" | "controlItem" | "supportingMembers";

export const emptyField = (): DraftField => ({ text: "", uncertain: [], confirmed: [] });

const toField = (f: IntakeField | undefined): DraftField => ({
  text: f?.text ?? "",
  uncertain: f?.uncertain ?? [],
  confirmed: [],
});

let counter = 0;
const nextId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${(counter += 1)}`;

const toRow = (prefix: string, r: IntakeRow): DraftRow => ({
  id: nextId(prefix),
  description: toField(r.description),
  owner: toField(r.owner),
  timing: toField(r.timing),
  status: r.status as RowStatus,
  controlItem: toField(r.controlItem),
  supportingMembers: toField(r.supportingMembers),
  // Signatures cannot be read reliably, so sign offs stay blank for hand signing.
  signOffs: emptyField(),
});

function snipFromPayload(payload: IntakeDraftPayload, sourcePaths: string[]): KpiSnip | null {
  const box = payload.pillarKpiBox;
  if (!box) return null;
  const sourcePath = sourcePaths[box.image] ?? sourcePaths[0];
  if (!sourcePath) return null;
  return { sourcePath, box: { x: box.x, y: box.y, w: box.w, h: box.h }, auto: true };
}

export function draftFromPayload(payload: IntakeDraftPayload, sourcePaths: string[]): IntakeDraft {
  const exactPaths =
    payload.sourceImages?.length &&
    payload.sourceImages.every(
      (index) => Number.isInteger(index) && index >= 0 && index < sourcePaths.length,
    )
      ? [...new Set(payload.sourceImages.map((index) => sourcePaths[index]))]
      : null;
  return {
    id: nextId("draft"),
    sourcePaths: exactPaths ?? sourcePaths,
    sourceAttribution: exactPaths || sourcePaths.length === 1 ? "exact" : "batch",
    title: toField(payload.title),
    category: payload.category,
    subgroup: payload.subgroup,
    leader: toField(payload.leader),
    background: toField(payload.background),
    // Goals are written later by the initiative leader, never read from pictures.
    goal: emptyDraftField(),
    pillarGoal: toField(payload.pillarGoal),
    pillarKpis: toField(payload.pillarKpis),
    pillarKpiSnip: snipFromPayload(payload, sourcePaths),
    methods: payload.methods.map((r) => toRow("m", r)),
    nextActions: payload.nextActions.map((r) => toRow("na", r)),
  };
}

/** Draft from a document read: no source pictures, but it remembers its file and slides. */
export function draftFromDocumentPayload(
  payload: IntakeDraftPayload,
  doc: { id: string; name: string },
): IntakeDraft {
  return {
    ...draftFromPayload({ ...payload, sourceImages: undefined, pillarKpiBox: null }, []),
    sourceAttribution: undefined,
    sourceDoc: { id: doc.id, name: doc.name, slides: payload.sourceSlides ?? [] },
  };
}

/**
 * Draft from a combined read. Photos give it source pictures (exact when the AI said which
 * photos), a deck gives it its file and slides, and a read of several files puts all of its
 * drafts in one tab.
 */
export function draftFromSources(
  payload: IntakeDraftPayload,
  opts: {
    imagePaths: string[];
    fromImages: boolean;
    doc: { id: string; name: string; slides: number[] } | null;
    readSet?: ReadSet;
  },
): IntakeDraft {
  const base = opts.fromImages
    ? draftFromPayload(payload, opts.imagePaths)
    : {
        ...draftFromPayload({ ...payload, sourceImages: undefined, pillarKpiBox: null }, []),
        sourceAttribution: undefined,
      };
  return {
    ...base,
    ...(opts.doc ? { sourceDoc: opts.doc } : {}),
    ...(opts.readSet ? { readSet: opts.readSet } : {}),
  };
}

/** New id shared by all drafts of one document upload. */
export const newDocumentId = (): string => nextId("doc");

/**
 * A flag stays unresolved while its text is still present in the field and the
 * reviewer has not confirmed it as correct. Editing the wording resolves it.
 */
export function unresolvedFlags(field: DraftField): string[] {
  return field.uncertain.filter(
    (flag) => !field.confirmed.includes(flag) && field.text.includes(flag),
  );
}

export function allFields(draft: IntakeDraft): DraftField[] {
  const rowFields = [...draft.methods, ...draft.nextActions].flatMap((r) => [
    r.description,
    r.owner,
    r.timing,
    r.controlItem,
    r.supportingMembers,
  ]);
  return [draft.title, draft.leader, draft.background, draft.goal, draft.pillarGoal, ...rowFields];
}

export function unresolvedCount(draft: IntakeDraft): number {
  return allFields(draft).reduce((sum, f) => sum + unresolvedFlags(f).length, 0);
}

export function readyToPublish(draft: IntakeDraft): boolean {
  return (
    draft.title.text.trim().length > 0 &&
    draft.category.trim().length > 0 &&
    unresolvedCount(draft) === 0
  );
}

/** Turns a title into a URL slug. Callers must still make it unique. */
export function slugifyTitle(title: string): string {
  const base = title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);
  return base || "initiative";
}

/** Appends -2, -3 … until the slug is free. */
export function uniqueSlug(base: string, taken: Iterable<string>): string {
  const used = new Set(taken);
  if (!used.has(base)) return base;
  let n = 2;
  while (used.has(`${base}-${n}`)) n += 1;
  return `${base}-${n}`;
}

function emptyDraftField(): DraftField {
  return { text: "", uncertain: [], confirmed: [] };
}
