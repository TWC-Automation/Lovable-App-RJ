import { StatusIcon } from "@/components/status/StatusIcon";
import { CATEGORIES, type Initiative } from "@/lib/initiatives/model";
import { useFitScale } from "@/hooks/useFitScale";
import { KpiChart } from "./KpiChart";
import { Maximize2 } from "lucide-react";
import { RichText } from "@/lib/richText";
import { copyrightLine, SlideHeaderBar } from "./SlideChrome";
import {
  ContextBlock,
  CurrentResultsList,
  MethodsTable,
  NextActionsTable,
  Section,
  hasSectionContent,
  type SectionZoomId,
} from "./slideSections";

interface Props {
  initiative: Initiative;
  index: number;
  total: number;
  onExpandKpi?: (kpi: Initiative["kpis"][number]) => void;
  /** Presenter-only: enables click-to-zoom on content blocks. */
  onExpandSection?: (section: SectionZoomId) => void;
  quarterLabel?: string;
}

/** A 1920x1080 slide rendered at native size; parent scales it. */
export function InitiativeSlide({
  initiative,
  index,
  total,
  onExpandKpi,
  onExpandSection,
  quarterLabel,
}: Props) {
  const cat = CATEGORIES.find((c) => c.id === initiative.category);
  const firstKpi = initiative.kpis[0];
  const label = quarterLabel ?? computeCurrentQuarterLabel();
  const { slideRef, footerRef, outerRef, innerRef, fontSize, scale, settled, overflow } =
    useFitScale(1080, 72, initiative.id);

  /** Wraps a block in a hover-to-zoom affordance when presenting. */
  const Zoomable = ({ id, children }: { id: SectionZoomId; children: React.ReactNode }) => {
    if (!onExpandSection || !hasSectionContent(initiative, id)) return <>{children}</>;
    return (
      <div
        role="button"
        tabIndex={0}
        onClick={() => onExpandSection(id)}
        onKeyDown={(e) => {
          if (e.key === "Enter") onExpandSection(id);
        }}
        className="group relative -m-2 rounded-md p-2 text-left transition hover:bg-black/[0.03] focus:outline-none focus:ring-2 focus:ring-[#046A38]"
        style={{ cursor: "zoom-in" }}
      >
        {children}
        <span
          className="pointer-events-none absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white opacity-0 transition group-hover:opacity-100"
          aria-hidden
        >
          <Maximize2 size={16} />
        </span>
      </div>
    );
  };

  return (
    <div
      ref={slideRef}
      className="relative bg-white text-black"
      style={{ width: 1920, height: 1080, fontFamily: "var(--font-sans)" }}
      data-slide-fit={settled ? "settled" : "measuring"}
      data-slide-overflow={Math.round(overflow)}
    >
      {/* Green header bar: logo + confidential marker */}
      <SlideHeaderBar />


      {/* Body: auto-fits so every row stays visible on the fixed 1080px slide. */}
      <div ref={outerRef} className="overflow-hidden px-16 pt-10">
        <div
          ref={innerRef}
          className="grid grid-cols-12 grid-rows-[auto_1fr] gap-x-8 gap-y-6 items-start"
          style={{
            fontSize,
            transform: `scale(${scale})`,
            transformOrigin: "top left",
            width: `${100 / scale}%`,
          }}
        >
          <div className="col-span-6 row-start-1 space-y-6">
            <div>
              <div className="flex items-center gap-6">
                <span
                  className="rounded-full px-5 py-2 text-[26px] font-bold uppercase tracking-widest"
                  style={{ background: "#046A38", color: "#FFFFFF" }}
                >
                  {cat?.name ?? initiative.category}
                </span>
                <p
                  className="text-[24px] font-bold uppercase tracking-[0.18em]"
                  style={{ color: "#046A38" }}
                >
                  {initiative.subgroup} #{initiative.codeNumber}
                </p>
              </div>
              <h1 className="mt-2 text-[38px] font-black leading-tight tracking-tight">
                <RichText text={initiative.title} />
              </h1>
            </div>
            <Zoomable id="context">
              <ContextBlock initiative={initiative} />
            </Zoomable>
          </div>

          <div className="col-span-6 row-start-2 space-y-6">
            <Zoomable id="methods">
              <Section title="Methods">
                <MethodsTable initiative={initiative} statusSize={Math.round(fontSize * 1.1)} />
              </Section>
            </Zoomable>
          </div>


          <div className="col-span-6 col-start-7 row-start-1 space-y-6">
            <div className="flex items-start gap-6">
              {firstKpi && (
                <div className="min-w-0 flex-1">
                  <Section title={firstKpi.name.trim() ? `KPI · ${firstKpi.name}` : "KPI"}>
                    {onExpandKpi ? (
                      <button
                        type="button"
                        onClick={() => onExpandKpi(firstKpi)}
                        className="group relative block w-full rounded-md text-left transition focus:outline-none focus:ring-2 focus:ring-[#046A38]"
                        style={{ cursor: "zoom-in" }}
                        aria-label={`Expand KPI ${firstKpi.name}`}
                      >
                        <KpiChart kpi={firstKpi} initiativeSlug={initiative.slug} />
                        <span
                          className="pointer-events-none absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white opacity-0 transition group-hover:opacity-100"
                          aria-hidden
                        >
                          <Maximize2 size={16} />
                        </span>
                      </button>
                    ) : (
                      <KpiChart kpi={firstKpi} initiativeSlug={initiative.slug} />
                    )}
                  </Section>
                </div>
              )}
              <div className="flex w-40 shrink-0 flex-col items-center gap-2 pt-2">
                <StatusIcon status={initiative.overallStatus} size={88} />
                <span className="text-[0.7em] font-bold uppercase tracking-wider text-neutral-700">
                  Status
                </span>
                <span
                  className="text-center font-bold text-neutral-800"
                  // Resolved px (not calc with em) so the capture pipeline measures
                  // the exact same line box as the on-screen render.
                  style={{ fontSize: fontSize * 0.85 + 8, lineHeight: 1.2 }}
                >
                  <RichText text={initiative.leader} />
                </span>
                <span className="text-[0.7em] font-bold uppercase tracking-wider text-neutral-700">
                  Leader
                </span>
              </div>
            </div>

          </div>

          <div className="col-span-6 col-start-7 row-start-2 space-y-6">
            <Zoomable id="nextActions">
              <Section title="Next Actions">
                <NextActionsTable
                  initiative={initiative}
                  statusSize={Math.round(fontSize * 1.1)}
                />
              </Section>
            </Zoomable>

            <Zoomable id="currentResults">
              <Section title="Current Results">
                <CurrentResultsList initiative={initiative} />
              </Section>
            </Zoomable>
          </div>

        </div>
      </div>

      {/* Footer */}
      <div
        ref={footerRef}
        className="absolute bottom-0 left-0 right-0 grid grid-cols-3 items-center px-16 py-4 text-sm font-semibold"
        style={{ background: "#000", color: "#fff" }}
      >
        <span className="text-white/70">{copyrightLine(label)}</span>
        <span className="text-center uppercase tracking-widest text-white/70">
          WW LE Review · {label}
        </span>
        <span className="text-right text-white/90">
          {index + 1} / {total}
        </span>
      </div>
    </div>
  );
}


function computeCurrentQuarterLabel(d: Date = new Date()): string {
  const q = Math.floor(d.getMonth() / 3) + 1;
  return `Q${q} ${d.getFullYear()}`;
}
