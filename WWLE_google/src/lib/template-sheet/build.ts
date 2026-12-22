/**
 * Shared model behind the downloadable planning-template sheet.
 *
 * Both the PDF and the Excel writer render this structure, so the two files
 * always contain identical content. It can be built from live initiatives or
 * from unpublished Builder drafts.
 *
 * One sheet per pillar sub-category: pillars that declare sub-categories (e.g.
 * Continuous Improvement → Operations, Commercial) produce one page each, while
 * pillars without sub-categories stay a single page.
 */

import {
  CATEGORIES,
  orderCategoryInitiatives,
  orderSubgroups,
  type Category,
  type Initiative,
} from "@/lib/initiatives/model";
import type { IntakeDraft, KpiSnip } from "@/lib/initiativeIntake";
import type { PillarInfo } from "@/lib/pillar-info/service";

export interface SheetMethodRow {
  method: string;
  controlItem: string;
  leader: string;
  timing: string;
  supportingMembers: string;
  signOffs: string;
}

export interface SheetInitiative {
  number: number;
  title: string;
  leader: string;
  /** Real method rows only; a single blank row when there are none. */
  rows: SheetMethodRow[];
}

export interface PillarSheet {
  categoryId: string;
  pillarName: string;
  /** Sub-category this page covers; empty for pillars without sub-categories. */
  subgroup: string;
  functionLabel: string;
  /** Pillar name plus sub-category, used for worksheet names. */
  sheetTitle: string;
  goalStatement: string;
  kpis: string;
  /** Builder drafts only: where to cut the Pillar KPI picture from. */
  kpiSnipSource?: KpiSnip;
  /** Resolved picture drawn inside the Pillar KPIs box. */
  kpiImage?: SheetImage;
  initiatives: SheetInitiative[];
}

export interface SheetImage {
  dataUrl: string;
  width: number;
  height: number;
}

export const SHEET_COLUMNS = [
  "#",
  "Major Initiative",
  "Major Initiative Leader",
  "Method",
  "Method Control Item",
  "Method Leader",
  "Method Timing",
  "Supporting Team Members",
  "Sign Offs",
] as const;

const blankRow = (): SheetMethodRow => ({
  method: "",
  controlItem: "",
  leader: "",
  timing: "",
  supportingMembers: "",
  signOffs: "",
});

/** Strips the light inline markup stored in rich-text fields. */
export function plainText(value: string): string {
  return value
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/\*\*/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

/** Methods only — the printed template caps initiatives at 5, so no spare row is added. */
function methodRows(rows: SheetMethodRow[]): SheetMethodRow[] {
  return rows.length > 0 ? rows : [blankRow()];
}

function sheetTitleFor(pillarName: string, subgroup: string): string {
  return subgroup ? `${pillarName} — ${subgroup}` : pillarName;
}

function groupBySubgroup<T>(items: T[], subgroupOf: (item: T) => string): Map<string, T[]> {
  const grouped = new Map<string, T[]>();
  for (const item of items) {
    const key = subgroupOf(item).trim();
    const list = grouped.get(key) ?? [];
    list.push(item);
    grouped.set(key, list);
  }
  return grouped;
}

/**
 * Sub-category keys of a category in display order. Categories without declared
 * sub-categories collapse into a single unnamed page.
 */
function sheetKeys(category: Category, subgroups: string[]): string[] {
  if (category.subgroupOrder.length === 0) return [""];
  return orderSubgroups(category, subgroups);
}

/** One sheet per pillar sub-category, in the app's pillar and initiative order. */
export function buildPillarSheets(
  initiatives: Initiative[],
  info: Map<string, PillarInfo>,
): PillarSheet[] {
  return CATEGORIES.flatMap((category) => {
    const items = orderCategoryInitiatives(category, initiatives);
    if (items.length === 0) return [];
    const meta = info.get(category.id);
    const grouped = groupBySubgroup(items, (i) => i.subgroup);
    const keys = sheetKeys(category, [...grouped.keys()]);

    return keys
      .map((key) => {
        const pageItems = category.subgroupOrder.length === 0 ? items : (grouped.get(key) ?? []);
        return { key, pageItems };
      })
      .filter(({ pageItems }) => pageItems.length > 0)
      .map(({ key, pageItems }) => ({
        categoryId: category.id,
        pillarName: category.name,
        subgroup: key,
        functionLabel: key || "All Functions",
        sheetTitle: sheetTitleFor(category.name, key),
        goalStatement: meta?.goalStatement ?? "",
        // The Pillar KPIs box shows the snip picture only.
        kpis: "",
        initiatives: pageItems.map((initiative, index) => ({
          number: index + 1,
          title: plainText(initiative.title),
          leader: plainText(initiative.leader),
          rows: methodRows(
            initiative.methods.map((m) => ({
              method: plainText(m.description),
              controlItem: plainText(m.controlItem ?? ""),
              leader: plainText(m.owner),
              timing: plainText(m.timing),
              supportingMembers: plainText(m.supportingMembers ?? ""),
              signOffs: plainText(m.signOffs ?? ""),
            })),
          ),
        })),
      }));
  });
}

/**
 * Sheets for unpublished Builder drafts, grouped the same way; drafts without a
 * pillar land in a single "Unassigned" page.
 */
export function buildDraftSheets(
  drafts: IntakeDraft[],
  info: Map<string, PillarInfo>,
): PillarSheet[] {
  const byCategory = groupBySubgroup(drafts, (d) => d.category || "unassigned");

  const buildPage = (
    categoryId: string,
    pillarName: string,
    subgroup: string,
    items: IntakeDraft[],
    meta: PillarInfo | undefined,
  ): PillarSheet => ({
    categoryId,
    pillarName,
    subgroup,
    functionLabel: subgroup || "All Functions",
    sheetTitle: sheetTitleFor(pillarName, subgroup),
    goalStatement:
      items.find((d) => d.pillarGoal.text.trim().length > 0)?.pillarGoal.text ||
      meta?.goalStatement ||
      "",
    kpis: "",
    kpiSnipSource: items.find((d) => d.pillarKpiSnip)?.pillarKpiSnip ?? undefined,
    initiatives: items.map((draft, index) => ({
      number: index + 1,
      title: plainText(draft.title.text),
      leader: plainText(draft.leader.text),
      rows: methodRows(
        draft.methods.map((m) => ({
          method: plainText(m.description.text),
          controlItem: plainText(m.controlItem.text),
          leader: plainText(m.owner.text),
          timing: plainText(m.timing.text),
          supportingMembers: plainText(m.supportingMembers.text),
          signOffs: plainText(m.signOffs.text),
        })),
      ),
    })),
  });

  const sheets: PillarSheet[] = [];
  for (const category of CATEGORIES) {
    const items = byCategory.get(category.id) ?? [];
    if (items.length === 0) continue;
    const meta = info.get(category.id);
    const grouped = groupBySubgroup(items, (d) => d.subgroup);
    const keys = sheetKeys(category, [...grouped.keys()]);
    for (const key of keys) {
      const pageItems = category.subgroupOrder.length === 0 ? items : (grouped.get(key) ?? []);
      if (pageItems.length === 0) continue;
      sheets.push(buildPage(category.id, category.name, key, pageItems, meta));
    }
  }

  const unassigned = byCategory.get("unassigned") ?? [];
  if (unassigned.length > 0) {
    sheets.push(buildPage("unassigned", "Unassigned", "", unassigned, info.get("unassigned")));
  }
  return sheets;
}

export function sheetFileName(base: string, extension: "pdf" | "xlsx"): string {
  const stamp = new Date().toISOString().slice(0, 10);
  return `${base}-${stamp}.${extension}`;
}
