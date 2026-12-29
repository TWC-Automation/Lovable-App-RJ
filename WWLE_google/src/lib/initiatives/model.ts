import type { RowStatus, Status } from "@/components/status/StatusIcon";
import { ShieldPlus, Users, Handshake, TrendingUp, Heart, type LucideIcon } from "lucide-react";

export interface MethodRow {
  id: string;
  status: RowStatus;
  description: string;
  owner: string;
  timing: string;
  /** When true, the timing text renders in red to flag a date at risk. */
  timingAlert?: boolean;
  /** Planning-template columns, used by the downloadable pillar sheet. */
  controlItem?: string;
  supportingMembers?: string;
  signOffs?: string;
}


export interface NextAction {
  id: string;
  description: string;
  owner: string;
  due: string;
  status: RowStatus;
  /** When true, the timing text renders in red to flag a date at risk. */
  timingAlert?: boolean;
}

export interface KpiPoint {
  period: string;
  actual: number | null;
  goal: number | null;
}

export interface Kpi {
  id: string;
  name: string;
  unit: string;
  mode: "data" | "image";
  imageUrl?: string;
  series: KpiPoint[];
}

export interface Initiative {
  id: string;
  slug: string;
  category: string;
  subgroup: string;
  title: string;
  leader: string;
  overallStatus: Status;
  background: string;
  goal: string;
  currentResults: string;
  methods: MethodRow[];
  nextActions: NextAction[];
  kpis: Kpi[];
  /** Display date (YYYY-MM-DD). */
  updatedAt: string;
  updatedBy: string;
  /** Full DB timestamp, used as the optimistic-concurrency token on save. */
  updatedAtRaw: string;
  /** Subgroup abbreviation, e.g. "SHW-O", "OC-GB", "OP". Derived, never stored. */
  code: string;
  /** Sequential number within the code group, 1-based. Derived, never stored. */
  codeNumber: number;
}

export type InitiativeContent = Omit<Initiative, "code" | "codeNumber">;

export interface Category {
  id: string;
  name: string;
  description: string;
  icon: LucideIcon;
  /** Explicit display order of subgroups within this category. Unknown subgroups fall to the end alphabetically. */
  subgroupOrder: string[];
}

export const CATEGORIES: Category[] = [
  {
    id: "safety",
    name: "Safety, Health & Wellness",
    description: "Food safety, worker safety, and team health",
    icon: ShieldPlus,
    subgroupOrder: ["Operations", "Commercial"],
  },
  {
    id: "people",
    name: "Our People",
    description: "Talent, culture, and development",
    icon: Users,
    subgroupOrder: [],
  },
  {
    id: "customers",
    name: "Our Customers",
    description: "Sales, partnerships, and customer success",
    icon: Handshake,
    subgroupOrder: ["Operations", "Growth — Branded", "Growth — Non-Branded"],
  },
  {
    id: "improvement",
    name: "Continuous Improvement",
    description: "Operational excellence and innovation",
    icon: TrendingUp,
    subgroupOrder: ["Operations", "Commercial"],
  },
  {
    id: "philanthropy",
    name: "Philanthropy",
    description: "Community impact and giving",
    icon: Heart,
    subgroupOrder: [],
  },
];

const ABBR_MAP: Record<string, (subgroup: string) => string> = {
  safety: (sg) => (sg === "Commercial" ? "SHW-C" : "SHW-O"),
  people: () => "OP",
  customers: (sg) => {
    if (sg.startsWith("Growth — Branded")) return "OC-GB";
    if (sg.startsWith("Growth — Non-Branded")) return "OC-GNB";
    return "OC-O";
  },
  improvement: (sg) => (sg === "Commercial" ? "CI-C" : "CI-O"),
  philanthropy: () => "P",
};

export function codeFor(category: string, subgroup: string): string {
  return ABBR_MAP[category]?.(subgroup) ?? category.toUpperCase();
}

/**
 * Display order of subgroups within a category: explicit order first, then any
 * unknown subgroup alphabetically. Shared by Home, Presenter and PDF export.
 */
export function orderSubgroups(category: Category, subgroups: Iterable<string>): string[] {
  const present = [...new Set(subgroups)];
  return [
    ...category.subgroupOrder.filter((k) => present.includes(k)),
    ...present.filter((k) => !category.subgroupOrder.includes(k)).sort((a, b) => a.localeCompare(b)),
  ];
}

/**
 * Initiatives of one category in Home-page order: grouped by subgroup in the
 * category's declared subgroup order, preserving the incoming order within each
 * subgroup (which is the stored sort order).
 */
export function orderCategoryInitiatives(
  category: Category,
  initiatives: Initiative[],
): Initiative[] {
  const items = initiatives.filter((i) => i.category === category.id);
  // Categories without declared subgroups are shown as one flat list (see Home).
  if (category.subgroupOrder.length === 0) return items;
  const grouped = new Map<string, Initiative[]>();
  for (const it of items) {
    const arr = grouped.get(it.subgroup) ?? [];
    arr.push(it);
    grouped.set(it.subgroup, arr);
  }
  return orderSubgroups(category, grouped.keys()).flatMap((sg) => grouped.get(sg) ?? []);
}

/** Assigns code + codeNumber in list order, so numbering stays derived from the data. */
export function assignCodes(rows: InitiativeContent[]): Initiative[] {
  const counters: Record<string, number> = {};
  return rows.map((row) => {
    const code = codeFor(row.category, row.subgroup);
    counters[code] = (counters[code] ?? 0) + 1;
    return { ...row, code, codeNumber: counters[code] };
  });
}

/**
 * Current results are stored as a single newline-separated string.
 * Each non-empty line is one bullet / one editable row.
 * A line prefixed with "- " is a sub-bullet of the bullet above it.
 */
export function resultLines(currentResults: string): string[] {
  return currentResults
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
}

export function joinResultLines(lines: string[]): string {
  return lines.join("\n");
}

/** One Current Results bullet: level 0 is a top-level bullet, level 1 a sub-bullet. */
export interface ResultBullet {
  text: string;
  level: 0 | 1;
}

const SUB_BULLET_MARKER = "- ";

/**
 * Parses stored current results into bullets. Legacy content without markers
 * parses as all top-level bullets. The first bullet is always top-level.
 */
export function parseResultBullets(currentResults: string): ResultBullet[] {
  const bullets: ResultBullet[] = [];
  for (const raw of resultLines(currentResults)) {
    const isSub = raw.startsWith(SUB_BULLET_MARKER);
    const text = isSub ? raw.slice(SUB_BULLET_MARKER.length).trim() : raw;
    if (text.length === 0) continue;
    bullets.push({ text, level: isSub && bullets.length > 0 ? 1 : 0 });
  }
  return bullets;
}

/** Serializes bullets back to the stored string, dropping empty rows. */
export function serializeResultBullets(bullets: ResultBullet[]): string {
  const out: string[] = [];
  for (const b of bullets) {
    const text = b.text.trim();
    if (text.length === 0) continue;
    out.push(b.level === 1 && out.length > 0 ? `${SUB_BULLET_MARKER}${text}` : text);
  }
  return joinResultLines(out);
}
