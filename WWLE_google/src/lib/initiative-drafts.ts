import type { KpiSnip as KpiSnipLike } from "@/lib/initiativeIntake";
/**
 * Shared model for the saved draft year built in the admin Initiative Builder.
 * Draft rows live in the backend so several admins can work on the same draft
 * of next year, and so a draft survives a reload or a change of computer.
 */

import type { Status } from "@/components/status/StatusIcon";
import {
  assignCodes,
  CATEGORIES,
  orderCategoryInitiatives,
  type Initiative,
  type InitiativeContent,
} from "@/lib/initiatives/model";
import { stripDocumentExtension } from "@/lib/documentIntake/fileTypes";
import { readyToPublish, unresolvedCount, type IntakeDraft } from "@/lib/initiativeIntake";

export interface DraftRecord {
  /** Row id in the backend. */
  id: string;
  targetYear: number;
  draft: IntakeDraft;
  sourcePaths: string[];
  /** Slug of the live initiative this draft became, or null while unpublished. */
  publishedSlug: string | null;
  publishedAt: string | null;
  updatedAt: string;
}

export type DraftPublishState = "unpublished" | "published" | "edited";

/** Whether a draft is live, live-but-since-edited, or not published yet. */
export function publishState(record: DraftRecord): DraftPublishState {
  if (!record.publishedSlug || !record.publishedAt) return "unpublished";
  return new Date(record.updatedAt) > new Date(record.publishedAt) ? "edited" : "published";
}

export const PUBLISH_STATE_LABEL: Record<DraftPublishState, string> = {
  unpublished: "Not published",
  published: "Published",
  edited: "Edited since publishing",
};

/** Splits records into the ones that can go live and the titles that cannot. */
export function splitForPublish(records: DraftRecord[]): {
  ready: DraftRecord[];
  skipped: string[];
} {
  const ready: DraftRecord[] = [];
  const skipped: string[] = [];
  for (const record of records) {
    if (readyToPublish(record.draft)) ready.push(record);
    else skipped.push(record.draft.title.text.trim() || "Untitled initiative");
  }
  return { ready, skipped };
}

/** How many drafts a publish would add versus update in place. */
export function publishCounts(records: DraftRecord[]): {
  added: number;
  updated: number;
  skipped: number;
} {
  const { ready, skipped } = splitForPublish(records);
  return {
    added: ready.filter((r) => !r.publishedSlug).length,
    updated: ready.filter((r) => !!r.publishedSlug).length,
    skipped: skipped.length,
  };
}

const draftSlug = (draft: IntakeDraft): string =>
  draft.title.text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100) || `draft-${draft.id}`;

/**
 * Maps drafts onto the live `Initiative` model so the draft year can be
 * previewed with the real home tiles and presenter slides. Nothing is written.
 */
export function draftsToInitiatives(drafts: IntakeDraft[]): Initiative[] {
  const content: InitiativeContent[] = drafts.map((draft) => ({
    id: draft.id,
    slug: draftSlug(draft),
    category: draft.category,
    subgroup: draft.subgroup,
    title: draft.title.text.trim() || "Untitled initiative",
    leader: draft.leader.text,
    overallStatus: "on_track" as Status,
    background: draft.background.text,
    goal: draft.goal.text,
    currentResults: "",
    methods: draft.methods.map((row) => ({
      id: row.id,
      status: row.status,
      description: row.description.text,
      owner: row.owner.text,
      timing: row.timing.text,
      controlItem: row.controlItem.text,
      supportingMembers: row.supportingMembers.text,
      signOffs: "",
    })),
    nextActions: draft.nextActions.map((row) => ({
      id: row.id,
      description: row.description.text,
      owner: row.owner.text,
      due: row.timing.text,
      status: row.status,
    })),
    kpis: [],
    updatedAt: new Date().toISOString().slice(0, 10),
    updatedBy: "Draft",
    updatedAtRaw: new Date().toISOString(),
  }));

  // Preview in the same order the site uses: pillar order, then sub-section order.
  const withCodes = assignCodes(content);
  const ordered = CATEGORIES.flatMap((cat) => orderCategoryInitiatives(cat, withCodes));
  const seen = new Set(ordered.map((i) => i.id));
  return [...ordered, ...withCodes.filter((i) => !seen.has(i.id))];
}

export interface DraftSourceGroup {
  /** Stable key derived from the images the drafts were read from. */
  key: string;
  label: string;
  records: DraftRecord[];
  /** Items across the group that still need a reviewer's attention. */
  pendingCount: number;
}

const groupKeyFor = (record: DraftRecord): string =>
  record.draft.readSet
    ? `set:${record.draft.readSet.id}`
    : record.sourcePaths.length > 0
      ? record.sourcePaths.join("|")
      : record.draft.sourceDoc
        ? `doc:${record.draft.sourceDoc.id}`
        : "manual";

const pillarLabel = (record: DraftRecord | undefined): string => {
  const id = record?.draft.category ?? "";
  return CATEGORIES.find((c) => c.id === id)?.name ?? "Unassigned";
};

/**
 * Groups draft records by the set of images they were read from, so step 2 of
 * the Builder can show one tab per analysed sheet. Labels use the pillar name
 * of the group's first draft, numbered when several groups share a pillar.
 */
export function groupDraftsBySource(records: DraftRecord[]): DraftSourceGroup[] {
  const buckets = new Map<string, DraftRecord[]>();
  for (const record of records) {
    const key = groupKeyFor(record);
    const existing = buckets.get(key);
    if (existing) existing.push(record);
    else buckets.set(key, [record]);
  }

  const earliest = (rows: DraftRecord[]): number =>
    Math.min(...rows.map((r) => new Date(r.updatedAt).getTime() || 0));

  const ordered = [...buckets.entries()].sort((a, b) => earliest(a[1]) - earliest(b[1]));

  const seen = new Map<string, number>();
  return ordered.map(([key, rows]) => {
    const base =
      key === "manual"
        ? "Manual"
        : key.startsWith("set:")
          ? (rows[0].draft.readSet?.label ?? "Combined files")
          : key.startsWith("doc:")
            ? (stripDocumentExtension(rows[0].draft.sourceDoc?.name ?? "") || "Document")
            : pillarLabel(rows[0]);
    const count = (seen.get(base) ?? 0) + 1;
    seen.set(base, count);
    return {
      key,
      label: count === 1 ? base : `${base} ${count}`,
      records: rows,
      pendingCount: rows.reduce((sum, r) => sum + unresolvedCount(r.draft), 0),
    };
  });
}

/** Sets one Pillar KPI picture on every draft that came from the same source image(s). */
export function applySnipToGroup<T extends { draft: { id: string; pillarKpiSnip?: KpiSnipLike | null } }>(
  records: T[],
  ids: string[],
  snip: KpiSnipLike | null,
): T[] {
  const set = new Set(ids);
  return records.map((r) => (set.has(r.draft.id) ? { ...r, draft: { ...r.draft, pillarKpiSnip: snip } } : r));
}

interface PathRecord {
  /** Saved copy of the links; read by the warning, tabs and publish. */
  sourcePaths?: string[];
  draft: { id: string; sourcePaths: string[]; pillarKpiSnip?: KpiSnipLike | null };
}

/** True when any draft still uses this uploaded picture, so it must not be deleted. */
export function isPathInUse(records: PathRecord[], path: string): boolean {
  return records.some(
    (r) => r.draft.sourcePaths.includes(path) || (r.sourcePaths?.includes(path) ?? false),
  );
}

/** Points every draft that used `oldPath` at `newPath`, including its Pillar KPI snip. */
export function replaceSourcePath<T extends PathRecord>(
  records: T[],
  oldPath: string,
  newPath: string,
): T[] {
  return records.map((r) => {
    const inRecord = r.sourcePaths?.includes(oldPath) ?? false;
    const snip = r.draft.pillarKpiSnip;
    const inSnip = snip?.sourcePath === oldPath;
    if (!r.draft.sourcePaths.includes(oldPath) && !inRecord && !inSnip) return r;
    const swap = (p: string) => (p === oldPath ? newPath : p);
    return {
      ...r,
      ...(r.sourcePaths ? { sourcePaths: r.sourcePaths.map(swap) } : {}),
      draft: {
        ...r.draft,
        sourcePaths: r.draft.sourcePaths.map((p) => (p === oldPath ? newPath : p)),
        pillarKpiSnip: snip && snip.sourcePath === oldPath ? { ...snip, sourcePath: newPath } : snip,
      },
    };
  });
}

/** Titles of drafts whose source picture (or KPI snip picture) is in `missingPaths`. */
export function draftsWithMissingSource(records: DraftRecord[], missingPaths: Set<string>): string[] {
  return records
    .filter(
      (r) =>
        r.sourcePaths.some((p) => missingPaths.has(p)) ||
        (r.draft.pillarKpiSnip?.sourcePath != null && missingPaths.has(r.draft.pillarKpiSnip.sourcePath)),
    )
    .map((r) => r.draft.title.text.trim() || "Untitled initiative");
}

export interface MissingSourceGroup {
  path: string;
  draftIds: string[];
  titles: string[];
}

/** Groups drafts by each missing source picture they use, in first-seen order. */
export function groupMissingSources(
  records: DraftRecord[],
  missingPaths: Set<string>,
): MissingSourceGroup[] {
  const map = new Map<string, MissingSourceGroup>();
  for (const r of records) {
    const paths = [
      ...r.sourcePaths,
      ...(r.draft.pillarKpiSnip?.sourcePath ? [r.draft.pillarKpiSnip.sourcePath] : []),
    ];
    for (const p of new Set(paths)) {
      if (!missingPaths.has(p)) continue;
      const g = map.get(p) ?? { path: p, draftIds: [], titles: [] };
      g.draftIds.push(r.draft.id);
      g.titles.push(r.draft.title.text.trim() || "Untitled initiative");
      map.set(p, g);
    }
  }
  return [...map.values()];
}

export interface PillarDetails {
  category: string;
  subgroup: string;
  pillarGoal: { text: string; uncertain: string[]; confirmed: string[] };
}

/** Applies the pillar, sub-section and pillar goal statement to every draft in one picture tab. */
export function applyPillarDetailsToGroup<
  T extends { draft: { id: string; category: string; subgroup: string; pillarGoal: { text: string; uncertain: string[]; confirmed: string[] } } },
>(records: T[], ids: string[], details: Partial<PillarDetails>): T[] {
  const set = new Set(ids);
  return records.map((r) => {
    if (!set.has(r.draft.id)) return r;
    const draft = { ...r.draft };
    if (details.category !== undefined) draft.category = details.category;
    if (details.subgroup !== undefined) draft.subgroup = details.subgroup;
    if (details.pillarGoal !== undefined) draft.pillarGoal = details.pillarGoal;
    return { ...r, draft };
  });
}
