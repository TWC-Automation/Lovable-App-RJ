import { createFileRoute, Link } from "@tanstack/react-router";
import { AppHeader } from "@/components/AppHeader";
import { StatusIcon, STATUS_META, type Status } from "@/components/status/StatusIcon";
import { CATEGORIES } from "@/lib/initiatives/model";
import { useInitiativesQuery } from "@/lib/initiatives/service";
import { HomeInitiativesView } from "@/components/home/HomeInitiativesView";
import { OwnerFilter } from "@/components/OwnerFilter";
import { useOwnerFilter } from "@/lib/useOwnerFilter";
import { useStatusFilter } from "@/lib/use-status-filter";
import { countLeaders, hasLeader } from "@/lib/leaders";

import { useAppState, formatQuarter } from "@/lib/appState";
import { cn } from "@/lib/utils";
import { HeroHeart } from "@/components/brand/hero-heart";
import { useEffect, useRef, useState } from "react";
import { useActiveSection } from "@/hooks/useActiveSection";
import { useScrollProgress } from "@/hooks/useScrollProgress";
import { ClipboardList, User, X } from "lucide-react";
import {
  HOME_COLLAPSE_STORAGE_KEY,
  expandCollapsed,
  parseCollapsed,
  serializeCollapsed,
  toggleCollapsed,
} from "@/lib/homeCollapse";

/** Muted fill for an active status filter, derived from the status tokens. */
const STATUS_TINT: Record<Status, string> = {
  complete: "color-mix(in oklab, var(--color-status-complete) 18%, transparent)",
  on_track: "color-mix(in oklab, var(--color-status-on-track) 18%, transparent)",
  at_risk: "color-mix(in oklab, var(--color-status-at-risk) 16%, transparent)",
  stopped: "color-mix(in oklab, var(--color-status-stopped) 16%, transparent)",
};

export const Route = createFileRoute("/_authenticated/")({
  head: () => ({
    meta: [
      { title: "Wonderful Way Level Enterprise (WW LE)" },
      {
        name: "description",
        content:
          "Wonderful Way Level Enterprise (WW LE) — track and present initiatives for The Wonderful Company.",
      },
      { property: "og:title", content: "Wonderful Way Level Enterprise (WW LE)" },
      {
        property: "og:description",
        content:
          "Wonderful Way Level Enterprise (WW LE) — track and present initiatives for The Wonderful Company.",
      },
    ],
  }),
  component: Index,
});

function Index() {
  const { data: loadedInitiatives, isPending, isError } = useInitiativesQuery();
  const allInitiatives = loadedInitiatives ?? [];
  const [ownerFilter, setOwnerFilter] = useOwnerFilter();
  const [statusFilter, setStatusFilter] = useStatusFilter();

  const { data: appState } = useAppState();
  const quarterLabel = formatQuarter(appState);
  // Read after mount: localStorage is not available during SSR.
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set<string>());

  useEffect(() => {
    try {
      setCollapsed(parseCollapsed(window.localStorage.getItem(HOME_COLLAPSE_STORAGE_KEY)));
    } catch {
      /* storage unavailable — every pillar stays expanded */
    }
  }, []);

  const persist = (next: Set<string>) => {
    setCollapsed(next);
    try {
      window.localStorage.setItem(HOME_COLLAPSE_STORAGE_KEY, serializeCollapsed(next));
    } catch {
      /* ignore */
    }
  };
  const ownerScoped = ownerFilter
    ? allInitiatives.filter((i) => hasLeader(i, ownerFilter))
    : allInitiatives;
  const leaderCounts = countLeaders(allInitiatives);
  // Counts stay tied to the owner-scoped set so they don't collapse to one box
  // while the user toggles between statuses.
  const counts: Record<Status, number> = { on_track: 0, complete: 0, at_risk: 0, stopped: 0 };
  ownerScoped.forEach((i) => {
    counts[i.overallStatus] += 1;
  });

  const initiatives = statusFilter
    ? ownerScoped.filter((i) => i.overallStatus === statusFilter)
    : ownerScoped;
  const isFiltered = Boolean(ownerFilter || statusFilter);
  const clearFilters = () => {
    setOwnerFilter(null);
    setStatusFilter(null);
  };

  const visibleCategories = CATEGORIES.filter(
    (cat) => !isFiltered || initiatives.some((i) => i.category === cat.id),
  );

  const activeSection = useActiveSection(visibleCategories.map((cat) => cat.id));
  const contentRef = useRef<HTMLDivElement>(null);
  const progress = useScrollProgress(contentRef);

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />

      <section className="relative overflow-hidden border-b border-border bg-hero-brand">
        <HeroHeart />
        <div className="relative z-10 mx-auto max-w-[1400px] px-6 py-12">
          <p className="kicker-lg hero-brand-kicker">
            {quarterLabel ? `${quarterLabel} — In Progress` : "In Progress"}
          </p>
          <h1 className="mt-2 text-4xl font-black tracking-tight hero-brand-title md:text-5xl">
            Wonderful Way Level Enterprise (WW LE)
          </h1>
          <div className="mt-6">
            <OwnerFilter
              initiatives={allInitiatives}
              value={ownerFilter}
              onChange={setOwnerFilter}
              filteredCount={initiatives.length}
            />
            {ownerFilter && (
              <Link
                to="/leader/$name"
                params={{ name: ownerFilter }}
                className="mt-3 inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground shadow-sm transition hover:border-primary hover:text-primary"
              >
                <ClipboardList size={16} /> View {ownerFilter}'s report
              </Link>
            )}
          </div>

          <p className="kicker hero-brand-kicker mt-8">Click a status to filter</p>
          <div className="mt-2 grid grid-cols-2 gap-3 md:grid-cols-4">
            {(["complete", "on_track", "at_risk", "stopped"] as Status[]).map((s) => {
              const active = statusFilter === s;
              return (
                <button
                  key={s}
                  type="button"
                  aria-pressed={active}
                  aria-label={
                    active
                      ? `Clear the ${STATUS_META[s].label} filter`
                      : `Filter to ${STATUS_META[s].label} initiatives`
                  }
                  onClick={() => setStatusFilter(active ? null : s)}
                  style={active ? { backgroundColor: STATUS_TINT[s] } : undefined}
                  className={cn(
                    "flex cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 text-left shadow-card transition",
                    "hover:-translate-y-0.5 hover:shadow-md motion-reduce:hover:translate-y-0",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2",
                    active
                      ? "border-foreground/40"
                      : "border-border bg-card hover:border-foreground/30",
                  )}
                >
                  <StatusIcon status={s} size={28} />
                  <div>
                    <div className="text-2xl font-black leading-none text-foreground">
                      {counts[s]}
                    </div>
                    <div
                      className={cn(
                        "text-xs font-semibold",
                        active ? "text-foreground" : "text-muted-foreground",
                      )}
                    >
                      {STATUS_META[s].label}
                    </div>
                  </div>
                  {active && <X size={14} className="ml-auto shrink-0 text-foreground/60" />}
                </button>
              );
            })}
          </div>
          {statusFilter && (
            <div className="mt-3">
              <button
                type="button"
                onClick={() => setStatusFilter(null)}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-2 text-xs font-semibold text-muted-foreground transition hover:border-foreground hover:text-foreground"
              >
                <X size={13} />
                Show all statuses
              </button>
            </div>
          )}
        </div>
      </section>

      <main className="mx-auto max-w-[1400px] space-y-10 px-6 py-12">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-[220px_minmax(0,1fr)]">
          <aside className="lg:sticky lg:top-20 lg:self-start">
            <p className="kicker mb-3">Pillars</p>
            <nav className="relative flex flex-col gap-1 border-l border-border">
              {/* Quiet vertical progress rail: how far through the pillars we are. */}
              <span
                aria-hidden="true"
                className="absolute -left-px top-0 w-0.5 rounded-full bg-primary/50 transition-[height] duration-150 ease-out motion-reduce:transition-none"
                style={{ height: `${progress * 100}%` }}
              />
              {visibleCategories.map((cat) => {
                const count = initiatives.filter((i) => i.category === cat.id).length;
                const Icon = cat.icon;
                const isActive = activeSection === cat.id;
                return (
                  <a
                    key={cat.id}
                    href={`#${cat.id}`}
                    onClick={() => persist(expandCollapsed(collapsed, cat.id))}
                    aria-current={isActive ? "true" : undefined}
                    className={cn(
                      "relative -ml-px flex items-center justify-between gap-3 border-l-2 px-4 py-2 text-sm transition hover:border-primary hover:text-foreground",
                      isActive
                        ? "border-primary font-bold text-foreground"
                        : "border-transparent font-semibold text-muted-foreground",
                    )}
                  >
                    <span className="flex items-center gap-2">
                      <Icon size={16} className="shrink-0" />
                      {cat.name}
                    </span>
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-xs font-bold text-foreground",
                        isActive ? "bg-primary/20" : "bg-muted",
                      )}
                    >
                      {count}
                    </span>
                  </a>
                );
              })}
            </nav>

            {leaderCounts.length > 0 && (
              <div className="mt-8">
                <p className="kicker mb-3">Leaders</p>
                <nav
                  aria-label="Filter by leader"
                  className="flex max-h-[40vh] flex-col gap-1 overflow-y-auto border-l border-border"
                >
                  {leaderCounts.map((l) => {
                    const active = ownerFilter?.toLowerCase() === l.name.toLowerCase();
                    return (
                      <div
                        key={l.name}
                        className={cn(
                          "-ml-px flex items-center border-l-2 text-sm transition hover:border-primary hover:text-foreground",
                          active
                            ? "border-primary font-bold text-foreground"
                            : "border-transparent font-semibold text-muted-foreground",
                        )}
                      >
                        <button
                          type="button"
                          aria-pressed={active}
                          title={active ? `Show all initiatives` : `Show ${l.name}'s initiatives`}
                          onClick={() => setOwnerFilter(active ? null : l.name)}
                          className="flex min-w-0 flex-1 items-center justify-between gap-3 py-2 pl-4 pr-2 text-left"
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <User size={16} className="shrink-0" />
                            <span className="truncate">{l.name}</span>
                          </span>
                          <span
                            className={cn(
                              "rounded-full px-2 py-0.5 text-xs font-bold text-foreground",
                              active ? "bg-primary/20" : "bg-muted",
                            )}
                          >
                            {l.count}
                          </span>
                        </button>
                        <Link
                          to="/leader/$name"
                          params={{ name: l.name }}
                          title={`Open ${l.name}'s report`}
                          aria-label={`Open ${l.name}'s report`}
                          className="mr-1 rounded p-1.5 text-muted-foreground transition hover:bg-muted hover:text-primary"
                        >
                          <ClipboardList size={15} />
                        </Link>
                      </div>
                    );
                  })}
                </nav>
              </div>
            )}
          </aside>

          <div ref={contentRef} className="min-w-0 space-y-12">
            {isFiltered && initiatives.length === 0 && (
              <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center">
                <p className="text-base font-semibold text-foreground">
                  No{statusFilter ? ` ${STATUS_META[statusFilter].label}` : ""} initiatives
                  {ownerFilter ? ` owned by ${ownerFilter}` : ""} this quarter.
                </p>
                <button
                  type="button"
                  onClick={clearFilters}
                  className="mt-3 inline-flex items-center rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:brightness-110"
                >
                  Show all initiatives
                </button>
              </div>
            )}

            {isPending && (
              <div className="rounded-xl border border-border bg-card p-10 text-center">
                <p className="text-sm font-semibold text-muted-foreground">Loading initiatives…</p>
              </div>
            )}
            {isError && (
              <div className="rounded-xl border border-destructive/40 bg-destructive/5 p-10 text-center">
                <p className="text-sm font-semibold text-destructive">
                  Could not load initiatives. Refresh the page to try again.
                </p>
              </div>
            )}
            <HomeInitiativesView
              initiatives={initiatives}
              categories={visibleCategories.filter(
                (cat) => !ownerFilter || initiatives.some((i) => i.category === cat.id),
              )}
              collapsed={collapsed}
              onToggleCollapsed={(id: string) => persist(toggleCollapsed(collapsed, id))}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
