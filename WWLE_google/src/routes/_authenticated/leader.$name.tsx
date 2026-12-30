import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { ArrowLeft, CalendarClock, ClipboardList, Flag } from "lucide-react";
import { AppHeader } from "@/components/AppHeader";
import {
  NoStatusIcon,
  StatusIcon,
  STATUS_META,
  type RowStatus,
  type Status,
} from "@/components/status/StatusIcon";
import { useInitiativesQuery } from "@/lib/initiatives/service";
import { buildLeaderReport, type ReportItem } from "@/lib/leaderReport";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/leader/$name")({
  head: ({ params }) => ({
    meta: [
      { title: `${params.name} — leader report` },
      { name: "description", content: "At-a-glance progress report for one initiative leader." },
    ],
  }),
  component: LeaderReportPage,
});

const STATUS_ORDER: Status[] = ["complete", "on_track", "at_risk", "stopped"];

function RowStatusIcon({ status, size = 18 }: { status: RowStatus; size?: number }) {
  return status === "none" ? (
    <NoStatusIcon size={size} />
  ) : (
    <StatusIcon status={status} size={size} />
  );
}

function Tile({
  value,
  label,
  tone,
  icon,
}: {
  value: number;
  label: string;
  tone?: "alert";
  icon?: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-lg border bg-card px-4 py-3 shadow-card",
        tone === "alert" && value > 0 ? "border-destructive/60" : "border-border",
      )}
    >
      {icon}
      <div>
        <div
          className={cn(
            "text-2xl font-black leading-none",
            tone === "alert" && value > 0 ? "text-destructive" : "text-foreground",
          )}
        >
          {value}
        </div>
        <div className="mt-1 text-xs font-semibold text-muted-foreground">{label}</div>
      </div>
    </div>
  );
}

function ItemList({
  title,
  hint,
  items,
  emptyText,
  tone,
}: {
  title: string;
  hint?: string;
  items: ReportItem[];
  emptyText: string;
  tone?: "alert";
}) {
  return (
    <section className="mt-10">
      <h2 className="kicker flex items-center gap-2">
        {title}
        <span
          className={cn(
            "rounded-full px-2 py-0.5 text-xs font-bold text-foreground",
            tone === "alert" && items.length > 0 ? "bg-destructive/20" : "bg-muted",
          )}
        >
          {items.length}
        </span>
      </h2>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
      <div className="mt-3 rounded-lg border border-border bg-card shadow-card">
        {items.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">{emptyText}</p>
        ) : (
          <ul className="divide-y divide-border">
            {items.map((it, idx) => (
              <li key={`${it.initiativeSlug}-${idx}`} className="flex items-start gap-3 p-4">
                <RowStatusIcon status={it.status} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-foreground">
                    {it.description || (
                      <span className="text-muted-foreground">(no description)</span>
                    )}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    <Link
                      to="/initiative/$slug"
                      params={{ slug: it.initiativeSlug }}
                      className="font-semibold text-foreground underline-offset-2 hover:text-primary hover:underline"
                    >
                      {it.initiativeLabel}
                    </Link>{" "}
                    · {it.initiativeTitle} · {it.kind === "method" ? "Method" : "Next action"}
                    {it.owner ? ` · Owner: ${it.owner}` : ""}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1 text-xs">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 font-semibold",
                      it.bucket === "past_due" || it.delayed
                        ? "text-destructive"
                        : "text-foreground",
                    )}
                  >
                    <CalendarClock size={12} />
                    {it.when.trim() || "No date"}
                  </span>
                  {it.delayed && (
                    <span className="rounded-full bg-destructive/15 px-2 py-0.5 font-bold text-destructive">
                      Delayed
                    </span>
                  )}
                  {it.ownedByPerson && !it.inLedInitiative && (
                    <span className="rounded-full bg-muted px-2 py-0.5 font-semibold text-muted-foreground">
                      Owner only
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function LeaderReportPage() {
  const { name } = Route.useParams();
  const { data, isPending, isError } = useInitiativesQuery();
  const report = useMemo(() => buildLeaderReport(data ?? [], name), [data, name]);

  const found = report.led.length > 0 || report.items.length > 0;
  const by = (b: ReportItem["bucket"]) => report.items.filter((i) => i.bucket === b);

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      <main className="mx-auto max-w-[1100px] px-6 py-10">
        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground shadow-sm transition hover:border-primary hover:text-primary"
        >
          <ArrowLeft size={16} /> Back to dashboard
        </Link>

        <p className="kicker mt-8">Leader report</p>
        <h1 className="mt-1 text-4xl font-black tracking-tight text-foreground">{name}</h1>

        {isPending && <p className="mt-8 text-sm text-muted-foreground">Loading initiatives…</p>}
        {isError && (
          <p className="mt-8 text-sm text-destructive">
            Could not load initiatives. Refresh the page to try again.
          </p>
        )}
        {!isPending && !isError && !found && (
          <p className="mt-8 rounded-lg border border-dashed border-border bg-card p-6 text-sm text-muted-foreground">
            No initiatives or rows found for “{name}”. Names are matched exactly as typed in the
            leader and owner fields.
          </p>
        )}

        {found && (
          <>
            <section className="mt-8">
              <h2 className="kicker">Initiatives they lead</h2>
              <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-5">
                <Tile
                  value={report.led.length}
                  label="Total led"
                  icon={<ClipboardList size={26} />}
                />
                {STATUS_ORDER.map((s) => (
                  <Tile
                    key={s}
                    value={report.statusCounts[s]}
                    label={STATUS_META[s].label}
                    icon={<StatusIcon status={s} size={26} />}
                  />
                ))}
              </div>
            </section>

            <section className="mt-8">
              <h2 className="kicker">Their methods and next actions</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Every method and next action in the initiatives they lead, plus any they are named
                as owner of elsewhere.
              </p>
              <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-5">
                <Tile
                  value={report.bucketCounts.past_due}
                  label="Past due"
                  tone="alert"
                  icon={<Flag size={24} className="text-destructive" />}
                />
                <Tile value={report.bucketCounts.upcoming} label="Upcoming" />
                <Tile value={report.bucketCounts.no_date} label="No date set" />
                <Tile value={report.bucketCounts.done} label="Done" />
                <Tile value={report.bucketCounts.stopped} label="Stopped" />
              </div>
            </section>

            <section className="mt-10">
              <h2 className="kicker">Initiatives led, one by one</h2>
              <div className="mt-3 rounded-lg border border-border bg-card shadow-card">
                {report.led.length === 0 ? (
                  <p className="p-4 text-sm text-muted-foreground">
                    {name} does not lead an initiative, but owns rows in others (below).
                  </p>
                ) : (
                  <ul className="divide-y divide-border">
                    {report.led.map((l) => (
                      <li key={l.slug}>
                        <Link
                          to="/initiative/$slug"
                          params={{ slug: l.slug }}
                          className="flex flex-wrap items-center gap-x-4 gap-y-1 p-4 transition hover:bg-muted/50"
                        >
                          <StatusIcon status={l.status} size={20} />
                          <span className="rounded-md border border-foreground px-2 py-0.5 text-xs font-black uppercase tracking-wider">
                            {l.label}
                          </span>
                          <span className="min-w-0 flex-1 text-sm font-semibold text-foreground">
                            {l.title}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {l.open} open · {l.done} done ·{" "}
                            <span
                              className={l.pastDue > 0 ? "font-bold text-destructive" : undefined}
                            >
                              {l.pastDue} past due
                            </span>{" "}
                            · {l.upcoming} upcoming
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>

            <ItemList
              title="Past due"
              hint="Has a date before today and is not marked Complete or Stopped."
              items={by("past_due")}
              emptyText="Nothing is past due."
              tone="alert"
            />
            <ItemList
              title="Upcoming"
              hint="Has a date today or later and is not yet finished. Soonest first."
              items={by("upcoming")}
              emptyText="Nothing upcoming has a date."
            />
            <ItemList
              title="No date set"
              hint="No date, or text such as “Ongoing” or “Q4” that cannot be compared with today."
              items={by("no_date")}
              emptyText="Every open row has a date."
            />

            {report.alsoOwnIn.length > 0 && (
              <section className="mt-10">
                <h2 className="kicker">Also owns rows in</h2>
                <div className="mt-3 rounded-lg border border-border bg-card shadow-card">
                  <ul className="divide-y divide-border">
                    {report.alsoOwnIn.map((a) => (
                      <li key={a.slug}>
                        <Link
                          to="/initiative/$slug"
                          params={{ slug: a.slug }}
                          className="flex flex-wrap items-center gap-x-4 gap-y-1 p-4 transition hover:bg-muted/50"
                        >
                          <span className="rounded-md border border-foreground px-2 py-0.5 text-xs font-black uppercase tracking-wider">
                            {a.label}
                          </span>
                          <span className="min-w-0 flex-1 text-sm font-semibold text-foreground">
                            {a.title}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {a.rows} {a.rows === 1 ? "row" : "rows"}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              </section>
            )}

            <p className="mt-10 text-xs text-muted-foreground">
              Dates saved as month/day (for example 6/30) are read as this year. Rows with a
              Complete or Stopped status are never counted as past due.
            </p>
          </>
        )}
      </main>
    </div>
  );
}
