import type { RowStatus, Status } from "@/components/status/StatusIcon";
import type { Initiative } from "@/lib/initiatives/model";
import { hasLeader } from "@/lib/leaders";
import { stripRichText } from "@/lib/richText";
import { parseTiming } from "@/lib/timing";

/**
 * Where a method or next action stands today.
 * - done: marked Complete
 * - stopped: marked Stopped
 * - past_due: has a real date before today and is not finished
 * - upcoming: has a real date today or later and is not finished
 * - no_date: no date, or free text such as "Ongoing" or "Q4"
 */
export type Bucket = "done" | "stopped" | "past_due" | "upcoming" | "no_date";

export interface ReportItem {
  kind: "method" | "action";
  initiativeSlug: string;
  initiativeLabel: string;
  initiativeTitle: string;
  description: string;
  owner: string;
  /** The date text exactly as stored, e.g. "6/30" or "Ongoing". */
  when: string;
  date: Date | null;
  status: RowStatus;
  /** The red "Delayed" flag on the row. */
  delayed: boolean;
  bucket: Bucket;
  /** True when this person is named as the row's owner. */
  ownedByPerson: boolean;
  /** True when this person leads the initiative the row sits in. */
  inLedInitiative: boolean;
}

export interface LedInitiativeSummary {
  slug: string;
  label: string;
  title: string;
  status: Status;
  open: number;
  pastDue: number;
  upcoming: number;
  done: number;
}

export interface LeaderReport {
  name: string;
  led: LedInitiativeSummary[];
  statusCounts: Record<Status, number>;
  items: ReportItem[];
  bucketCounts: Record<Bucket, number>;
  /** Initiatives this person does not lead but owns at least one row in. */
  alsoOwnIn: { slug: string; label: string; title: string; rows: number }[];
}

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

export function bucketFor(status: RowStatus, date: Date | null, today: Date): Bucket {
  if (status === "complete") return "done";
  if (status === "stopped") return "stopped";
  if (!date) return "no_date";
  return date < startOfDay(today) ? "past_due" : "upcoming";
}

function ownsRow(owner: string, name: string): boolean {
  return hasLeader({ leader: owner }, name);
}

export function buildLeaderReport(
  initiatives: Initiative[],
  name: string,
  today: Date = new Date(),
): LeaderReport {
  const statusCounts: Record<Status, number> = { on_track: 0, complete: 0, at_risk: 0, stopped: 0 };
  const items: ReportItem[] = [];
  const led: LedInitiativeSummary[] = [];
  const alsoOwnIn: LeaderReport["alsoOwnIn"] = [];

  for (const i of initiatives) {
    const leads = hasLeader(i, name);
    const label = `${i.code} #${i.codeNumber}`;
    const rows = [
      ...i.methods.map((m) => ({
        kind: "method" as const,
        description: m.description,
        owner: m.owner,
        when: m.timing,
        status: m.status,
        delayed: m.timingAlert === true,
      })),
      ...i.nextActions.map((n) => ({
        kind: "action" as const,
        description: n.description,
        owner: n.owner,
        when: n.due,
        status: n.status ?? ("on_track" as RowStatus),
        delayed: n.timingAlert === true,
      })),
    ];

    const mine: ReportItem[] = [];
    for (const r of rows) {
      const owned = ownsRow(r.owner, name);
      if (!leads && !owned) continue;
      const date = parseTiming(r.when, today.getFullYear());
      mine.push({
        ...r,
        description: stripRichText(r.description).trim(),
        initiativeSlug: i.slug,
        initiativeLabel: label,
        initiativeTitle: i.title,
        date,
        bucket: bucketFor(r.status, date, today),
        ownedByPerson: owned,
        inLedInitiative: leads,
      });
    }
    items.push(...mine);

    if (leads) {
      statusCounts[i.overallStatus] += 1;
      led.push({
        slug: i.slug,
        label,
        title: i.title,
        status: i.overallStatus,
        open: mine.filter((m) => m.bucket !== "done" && m.bucket !== "stopped").length,
        pastDue: mine.filter((m) => m.bucket === "past_due").length,
        upcoming: mine.filter((m) => m.bucket === "upcoming").length,
        done: mine.filter((m) => m.bucket === "done").length,
      });
    } else if (mine.length > 0) {
      alsoOwnIn.push({ slug: i.slug, label, title: i.title, rows: mine.length });
    }
  }

  const bucketCounts: Record<Bucket, number> = {
    done: 0,
    stopped: 0,
    past_due: 0,
    upcoming: 0,
    no_date: 0,
  };
  for (const it of items) bucketCounts[it.bucket] += 1;

  const byDate = (a: ReportItem, b: ReportItem) =>
    (a.date?.getTime() ?? Infinity) - (b.date?.getTime() ?? Infinity);
  items.sort(byDate);

  return { name, led, statusCounts, items, bucketCounts, alsoOwnIn };
}
