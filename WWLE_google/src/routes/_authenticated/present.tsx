import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { ScaledSlide } from "@/components/slide/ScaledSlide";
import { InitiativeSlide } from "@/components/slide/InitiativeSlide";
import { SectionDividerSlide } from "@/components/slide/SectionDividerSlide";
import { useAppState, formatQuarter } from "@/lib/appState";
import { SlideTimer } from "@/components/slide-timer";
import { PillarSummarySlide } from "@/components/slide/PillarSummarySlide";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { useInitiatives } from "@/lib/initiatives/service";
import { StatusIcon } from "@/components/status/StatusIcon";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, Maximize2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Initiative } from "@/lib/initiatives/model";
import { CoverSlide } from "@/components/slide/CoverSlide";
import { buildDeckEntries } from "@/lib/slide-deck";
import { SectionZoomOverlay } from "@/components/slide/SectionZoomOverlay";
import { hasSectionContent, type SectionZoomId } from "@/components/slide/slideSections";
import type { ZoomPaneId } from "@/lib/zoom-panes";

const SECTION_KEYS: Record<string, SectionZoomId> = {
  "1": "context",
  "2": "methods",
  "3": "nextActions",
  "4": "currentResults",
};


export const Route = createFileRoute("/_authenticated/present")({
  head: () => ({
    meta: [
      { title: "Present — Wonderful Way Level Enterprise (WW LE)" },
      {
        name: "description",
        content: "Leadership presenter view for Wonderful Way Level Enterprise (WW LE) initiatives.",
      },
    ],
  }),
  validateSearch: (s: Record<string, unknown>) => ({
    slide: typeof s.slide === "number" ? s.slide : Number(s.slide ?? 0) || 0,
  }),
  component: PresentPage,
});

function PresentPage() {
  const initiatives = useInitiatives();
  const { slide } = Route.useSearch();
  const navigate = useNavigate({ from: "/present" });

  const { data: appState } = useAppState();
  const quarter = useMemo(() => formatQuarter(appState), [appState]);

  const includeSummaries = appState?.includePillarScorecards ?? true;
  const entries = useMemo(
    () => buildDeckEntries(initiatives, { includeSummaries }),
    [initiatives, includeSummaries],
  );

  const total = entries.length;
  const initiativesTotal = initiatives.length;
  const current = Math.max(0, Math.min(total - 1, slide));
  const go = (n: number) =>
    navigate({ search: { slide: Math.max(0, Math.min(total - 1, n)) }, replace: true });

  const entry = entries[current];
  const [zoom, setZoom] = useState<{
    pane: ZoomPaneId;
    kpi?: Initiative["kpis"][number];
  } | null>(null);

  useEffect(() => {
    setZoom(null);
  }, [current]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (zoom) return;
      if (e.key === "ArrowRight" || e.key === " ") {
        e.preventDefault();
        go(current + 1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        go(current - 1);
      } else if (e.key === "f" || e.key === "F") {
        document.documentElement.requestFullscreen?.();
      } else if (e.key === "Escape") {
        // Browsers already use Esc to leave fullscreen (and do not pass that keypress to the
        // page). Outside fullscreen, Esc leaves the presenter and returns to the dashboard.
        if (document.fullscreenElement) void document.exitFullscreen?.();
        else void navigate({ to: "/" });
      } else if (e.key === "z" || e.key === "Z") {
        if (entry?.kind === "initiative" && entry.initiative.kpis[0]) {
          e.preventDefault();
          setZoom({ pane: "kpi", kpi: entry.initiative.kpis[0] });
        }
      } else if (SECTION_KEYS[e.key]) {
        if (entry?.kind === "initiative") {
          const section = SECTION_KEYS[e.key];
          if (hasSectionContent(entry.initiative, section)) {
            e.preventDefault();
            setZoom({ pane: section });
          }
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [current, total, zoom, entry]);


  return (
    <div className="flex h-screen flex-col bg-neutral-900 text-white [@media(max-height:500px)]:h-auto [@media(max-height:500px)]:min-h-dvh">
      {/* Top control bar */}
      <div className="flex h-12 shrink-0 items-center justify-between border-b border-white/10 bg-black px-4">
        <Link
          to="/"
          className="flex items-center gap-3 text-xs font-semibold text-white/70 hover:text-white"
        >
          <X size={14} /> Exit presenter
        </Link>
        <div className="flex items-center gap-3">
          <BrandLogo variant="horizontal-reverse" height={16} />
          <span className="text-xs font-semibold uppercase tracking-widest text-white/60">
            {quarter} · WW LE Review
          </span>
        </div>
        <button
          onClick={() => document.documentElement.requestFullscreen?.()}
          className="flex items-center gap-1.5 text-xs font-semibold text-white/70 hover:text-white"
        >
          <Maximize2 size={14} /> Fullscreen (F)
        </button>
      </div>

      {/* Slide */}
      <div className="relative min-h-0 flex-1 p-4 [@media(max-height:500px)]:aspect-video [@media(max-height:500px)]:w-full [@media(max-height:500px)]:flex-none">
        <button
          onClick={() => go(current - 1)}
          disabled={current === 0}
          aria-label="Previous slide"
          className="absolute left-2 top-1/2 z-20 -translate-y-1/2 rounded-full bg-foreground/60 p-2 text-background shadow-lg backdrop-blur-sm transition hover:bg-foreground/80 disabled:pointer-events-none disabled:opacity-20 sm:left-4 lg:p-3"
        >
          <ChevronLeft className="h-9 w-9 lg:h-14 lg:w-14" strokeWidth={2.5} />
        </button>
        <button
          onClick={() => go(current + 1)}
          disabled={current >= total - 1}
          aria-label="Next slide"
          className="absolute right-2 top-1/2 z-20 -translate-y-1/2 rounded-full bg-foreground/60 p-2 text-background shadow-lg backdrop-blur-sm transition hover:bg-foreground/80 disabled:pointer-events-none disabled:opacity-20 sm:right-4 lg:p-3"
        >
          <ChevronRight className="h-9 w-9 lg:h-14 lg:w-14" strokeWidth={2.5} />
        </button>
        {appState?.slideTimerEnabled && (
          <SlideTimer slideKey={current} style={appState.slideTimerStyle} />
        )}
        {entry ? (
          <ScaledSlide className="h-full w-full" background="#0a0a0a">
            {entry.kind === "cover" ? (
              <CoverSlide quarter={quarter} />
            ) : entry.kind === "divider" ? (
              <SectionDividerSlide sectionName={entry.sectionName} quarter={quarter} />
            ) : entry.kind === "summary" ? (
              <PillarSummarySlide
                sectionName={entry.sectionName}
                categoryName={entry.categoryName}
                quarter={quarter}
                initiatives={entry.initiatives}
              />
            ) : (
              <InitiativeSlide
                initiative={entry.initiative}
                index={entry.initiativeIndex}
                total={initiativesTotal}
                quarterLabel={quarter}
                onExpandKpi={(kpi) =>
                  setZoom({ pane: "kpi", kpi })
                }
                onExpandSection={(section) => setZoom({ pane: section })}

              />
            )}
          </ScaledSlide>
        ) : (
          <div className="flex h-full items-center justify-center text-white/60">
            No initiatives yet.
          </div>
        )}
      </div>

      {/* Thumbnail strip + nav */}
      <div className="shrink-0 border-t border-white/10 bg-black">
        <div className="flex items-center gap-3 px-4 py-3">
          <button
            onClick={() => go(current - 1)}
            disabled={current === 0}
            className="rounded-md border border-white/15 p-2 text-white/80 hover:bg-white/10 disabled:opacity-30"
          >
            <ChevronLeft size={16} />
          </button>
          <div className="flex flex-1 gap-2 overflow-x-auto py-1">
            {entries.map((e, idx) => (
              <button
                key={e.id}
                onClick={() => go(idx)}
                className={cn(
                  "flex shrink-0 items-center gap-2 rounded-md border px-3 py-2 text-left text-xs transition",
                  idx === current
                    ? "border-primary bg-white/10 text-white"
                    : "border-white/10 text-white/60 hover:bg-white/5 hover:text-white",
                  e.kind === "divider" && "bg-primary/10",
                )}
              >
                <span className="font-mono text-[10px] text-white/40">{idx + 1}</span>
                {e.kind === "initiative" ? (
                  <>
                    <StatusIcon status={e.initiative.overallStatus} size={14} />
                    <span className="max-w-[200px] truncate font-semibold">
                      {e.initiative.title}
                    </span>
                  </>
                ) : e.kind === "cover" ? (
                  <span className="whitespace-nowrap font-bold uppercase tracking-wider text-primary">
                    Wonderful Way Level Enterprise (WW LE)
                  </span>
                ) : e.kind === "summary" ? (
                  <span className="max-w-[200px] truncate font-bold uppercase tracking-wider text-primary">
                    § {e.sectionName} — Summary
                  </span>
                ) : (
                  <span className="max-w-[200px] truncate font-bold uppercase tracking-wider text-primary">
                    § {e.sectionName}
                  </span>
                )}
              </button>
            ))}
          </div>
          <button
            onClick={() => go(current + 1)}
            disabled={current >= total - 1}
            className="rounded-md border border-white/15 p-2 text-white/80 hover:bg-white/10 disabled:opacity-30"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      {zoom && entry?.kind === "initiative" && (
        <SectionZoomOverlay
          initiative={entry.initiative}
          initialPane={zoom.pane}
          kpi={zoom.kpi}
          onClose={() => setZoom(null)}
        />
      )}

    </div>
  );
}
