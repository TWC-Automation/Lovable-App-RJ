import type { Status } from "@/components/status/StatusIcon";
import {
  CATEGORIES,
  orderSubgroups,
  type Category,
  type Initiative,
} from "@/lib/initiatives/model";
import { stripRichText } from "@/lib/richText";

/**
 * Exception-first ordering used by the pillar summary slide. Derived entirely
 * from the stored status — never from AI output.
 */
export const STATUS_SORT: Record<Status, number> = {
  stopped: 0,
  at_risk: 1,
  on_track: 2,
  complete: 3,
};

/** Statuses that get the expanded, emphasised row treatment. */
export function isException(status: Status | "none"): status is "stopped" | "at_risk" {
  return status === "stopped" || status === "at_risk";
}

export interface PillarCounts {
  total: number;
  on_track: number;
  complete: number;
  at_risk: number;
  stopped: number;
}

export function countByStatus(initiatives: readonly Initiative[]): PillarCounts {
  const counts: PillarCounts = { total: 0, on_track: 0, complete: 0, at_risk: 0, stopped: 0 };
  for (const initiative of initiatives) {
    counts.total += 1;
    counts[initiative.overallStatus] += 1;
  }
  return counts;
}

/** Stable exception-first sort: stopped, at risk, on track, complete. */
export function sortExceptionFirst(initiatives: readonly Initiative[]): Initiative[] {
  return initiatives
    .map((initiative, index) => ({ initiative, index }))
    .sort(
      (a, b) =>
        STATUS_SORT[a.initiative.overallStatus] - STATUS_SORT[b.initiative.overallStatus] ||
        a.index - b.index,
    )
    .map((entry) => entry.initiative);
}

export interface PillarGroup {
  /** Subgroup heading, or null when the pillar declares no subgroups. */
  subgroup: string | null;
  initiatives: Initiative[];
}

/** Slide identifier: the code group plus its sequence number, e.g. "SHW-O1". */
export function displayCode(code: string, codeNumber: number): string {
  return `${code}${codeNumber}`;
}

export function findCategoryByName(name: string): Category | undefined {
  return CATEGORIES.find((category) => category.name === name);
}

/**
 * Groups a pillar's initiatives under their stored subgroup headings when the
 * category declares them, otherwise returns one flat list. Stored order is
 * preserved so the portfolio column reads in initiative-code order and stays
 * in step with the attention column at right.
 */
export function groupPillarInitiatives(
  category: Category | undefined,
  initiatives: readonly Initiative[],
): PillarGroup[] {
  if (!category || category.subgroupOrder.length === 0) {
    return [{ subgroup: null, initiatives: [...initiatives] }];
  }
  const ordered = [...initiatives];
  const names = orderSubgroups(
    category,
    ordered.map((initiative) => initiative.subgroup),
  );
  return names
    .map((subgroup) => ({
      subgroup,
      initiatives: ordered.filter((i) => i.subgroup === subgroup),
    }))
    .filter((group) => group.initiatives.length > 0);
}

/** Truncates to a word budget without inventing or reflowing content. */
export function limitWords(text: string, maxWords: number): string {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (!cleaned) return "";
  const words = cleaned.split(" ");
  if (words.length <= maxWords) return cleaned;
  return (
    words
      .slice(0, maxWords)
      .join(" ")
      .replace(/[,;:.\u2014-]+$/, "") + "…"
  );
}

export interface PillarSourceInitiative {
  id: string;
  code: string;
  title: string;
  subgroup: string;
  leader: string;
  status: Status;
  goal: string;
  background: string;
  currentResults: string;
  flaggedRows: string[];
  nextActions: string[];
}

export interface PillarSource {
  pillar: string;
  quarter: string;
  initiatives: PillarSourceInitiative[];
}

const clip = (value: string, max: number) =>
  stripRichText(value).replace(/\s+/g, " ").trim().slice(0, max);

/**
 * The only content handed to the AI layer: existing stored text. Rows carrying
 * a `timingAlert` are surfaced separately because they are the sole stored
 * signal of a date at risk.
 */
export function buildPillarSource(
  pillar: string,
  quarter: string,
  initiatives: readonly Initiative[],
): PillarSource {
  return {
    pillar,
    quarter,
    initiatives: initiatives.map((initiative) => ({
      id: initiative.id,
      code: `${initiative.code} #${initiative.codeNumber}`,
      title: clip(initiative.title, 200),
      subgroup: initiative.subgroup,
      leader: initiative.leader,
      status: initiative.overallStatus,
      goal: clip(initiative.goal, 600),
      background: clip(initiative.background, 600),
      currentResults: clip(initiative.currentResults, 1600),
      flaggedRows: [
        ...initiative.methods
          .filter((m) => m.timingAlert)
          .map((m) => `${clip(m.description, 200)} (timing ${m.timing})`),
        ...initiative.nextActions
          .filter((a) => a.timingAlert)
          .map((a) => `${clip(a.description, 200)} (timing ${a.due})`),
      ].slice(0, 6),
      nextActions: initiative.nextActions
        .slice(0, 6)
        .map((a) => `${clip(a.description, 200)}${a.due ? ` (timing ${a.due})` : ""}`),
    })),
  };
}

/** Stable cache key: regenerate only when the source content actually changes. */
export function pillarSourceFingerprint(source: PillarSource): string {
  let hash = 0;
  const json = JSON.stringify(source);
  for (let i = 0; i < json.length; i++) {
    hash = (hash * 31 + json.charCodeAt(i)) | 0;
  }
  return `${source.pillar}:${source.initiatives.length}:${hash}`;
}

export interface FlaggedMethod {
  id: string;
  status: Status;
  description: string;
  timing: string;
  timingAlert: boolean;
}

/**
 * Pairing palette used to visually connect a portfolio row on the left with its
 * detail block on the right. Literal hex values keep the slide identical in the
 * browser, in dark mode, and in the rasterised PDF export. Shades are derived
 * from the initiative's own status: blues for At Risk (blue triangle), reds for
 * Stopped (red X), so a pair color always reads as its status.
 */
export interface PairColor {
  /** Rail, badge fill and border. */
  solid: string;
  /** Very light row/block background tint. */
  tint: string;
}

/**
 * Blue ramp used for At Risk initiatives. One hue family stepped only in
 * lightness, so a different shade reads as a different item, never as a
 * different status.
 */
export const AT_RISK_COLORS: readonly PairColor[] = [
  { solid: "#12406F", tint: "#E5EDF4" },
  { solid: "#1F5FA8", tint: "#E7F0FA" },
  { solid: "#2E7DCB", tint: "#EAF3FC" },
  { solid: "#5199DD", tint: "#EDF5FD" },
];

/** Red ramp used for Stopped initiatives, stepped in lightness within one hue. */
export const STOPPED_COLORS: readonly PairColor[] = [
  { solid: "#8E1414", tint: "#F6E6E6" },
  { solid: "#C81E1E", tint: "#FBE8E8" },
  { solid: "#DE4747", tint: "#FDECEC" },
  { solid: "#EB7070", tint: "#FDF1F1" },
];

/** Neutral ramp for the rare case a flagged method sits under a non-exception initiative. */
export const NEUTRAL_COLORS: readonly PairColor[] = [{ solid: "#4A4A4A", tint: "#F1F1F1" }];

function rampForStatus(status: Status): readonly PairColor[] {
  if (status === "stopped") return STOPPED_COLORS;
  if (status === "at_risk") return AT_RISK_COLORS;
  return NEUTRAL_COLORS;
}

/**
 * Deterministic shade for the nth flagged initiative of a given status. Shades
 * cycle within the status hue so same-status pairs stay distinguishable.
 */
export function pairColorForStatus(status: Status, occurrence: number): PairColor {
  const ramp = rampForStatus(status);
  const index = ((occurrence % ramp.length) + ramp.length) % ramp.length;
  return ramp[index];
}

export interface FlaggedMethodGroup {
  initiativeId: string;
  code: string;
  title: string;
  /** Initiative status driving the pair hue. */
  status: Status;
  /** Shared pair color printed in both slide columns. */
  color: PairColor;
  methods: FlaggedMethod[];
}

/**
 * Deterministic source for the "Areas Requiring Attention" column: every
 * Methods row stored as At Risk or Stopped, grouped by initiative in the same
 * stored order used by the portfolio column, so the two columns stay in step.
 * No AI involvement.
 */
export function collectFlaggedMethods(initiatives: readonly Initiative[]): FlaggedMethodGroup[] {
  const seen: Partial<Record<Status, number>> = {};
  return initiatives
    .map((initiative) => ({
      initiativeId: initiative.id,
      code: displayCode(initiative.code, initiative.codeNumber),
      title: stripRichText(initiative.title).trim(),
      status: initiative.overallStatus,
      color: NEUTRAL_COLORS[0],
      methods: initiative.methods
        .flatMap((method) => (isException(method.status) ? [{ ...method, status: method.status }] : []))
        .map((method) => ({
          id: method.id,
          status: method.status,
          description: stripRichText(method.description).replace(/\s+/g, " ").trim(),
          timing: stripRichText(method.timing).trim(),
          timingAlert: method.timingAlert === true,
        })),
    }))
    .filter((group) => group.methods.length > 0)
    .map((group) => {
      const occurrence = seen[group.status] ?? 0;
      seen[group.status] = occurrence + 1;
      return { ...group, color: pairColorForStatus(group.status, occurrence) };
    });
}

export interface FlaggedMarker {
  /** Total flagged methods (at risk plus stopped). */
  count: number;
  /** Methods stored as At Risk. */
  atRisk: number;
  /** Methods stored as Stopped. */
  stopped: number;
  color: PairColor;
}

/** Pair color and flagged-method counts per initiative id, for the portfolio column. */
export function flaggedMarkerIndex(
  groups: readonly FlaggedMethodGroup[],
): Map<string, FlaggedMarker> {
  return new Map(
    groups.map((group) => [
      group.initiativeId,
      {
        count: group.methods.length,
        atRisk: group.methods.filter((method) => method.status === "at_risk").length,
        stopped: group.methods.filter((method) => method.status === "stopped").length,
        color: group.color,
      },
    ]),
  );
}
