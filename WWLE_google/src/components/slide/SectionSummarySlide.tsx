import { copyrightLine, SlideHeaderBar } from "./SlideChrome";

import { StatusIcon, STATUS_META, type Status } from "@/components/status/StatusIcon";
import { useFitScale } from "@/hooks/useFitScale";
import type { Initiative } from "@/lib/initiatives/model";
import { stripRichText } from "@/lib/richText";
import type { PillarSummary } from "@/lib/pillar-summary-prompt";
import {
  collectFlaggedMethods,
  countByStatus,
  displayCode,
  findCategoryByName,
  flaggedMarkerIndex,
  groupPillarInitiatives,
  isException,
} from "@/lib/pillarSummary";

import type { PillarSummaryState } from "@/lib/pillarSummary.service";

interface Props {
  sectionName: string;
  categoryName: string;
  quarter: string;
  initiatives: Initiative[];
  /** AI-condensed narrative; the slide renders fully without it. */
  summary?: PillarSummary | null;
  summaryState?: PillarSummaryState;
}

const COUNT_ORDER: Status[] = ["complete", "on_track", "at_risk", "stopped"];
/** Method tallies read At Risk first, then Stopped. */
const METHOD_TALLY_ORDER = ["at_risk", "stopped"] as const;
/** Literal status hues so the tally prints identically in browser and PDF. */
const METHOD_TALLY_COLOR: Record<"at_risk" | "stopped", string> = {
  at_risk: "#1F5FA8",
  stopped: "#C81E1E",
};
const FALLBACK_PROGRESS = "No current progress update available.";
/**
 * Rail color for initiatives that carry flagged methods while their overall
 * status is not an exception: the accent strip reads green, the body keeps the
 * neutral tint.
 */
const ON_TRACK_RAIL = "#046A38";

/**
 * Deterministic fallback progress line, taken straight from stored text. No
 * word budget: the layout clamps by rendered line so lines always fill.
 */
function fallbackProgress(initiative: Initiative): string {
  const source = (
    stripRichText(initiative.currentResults).trim() || stripRichText(initiative.goal).trim()
  )
    .replace(/\s+/g, " ")
    .trim();
  return source || FALLBACK_PROGRESS;
}

/** Clamps text to a whole number of rendered lines, ellipsis only at the end. */
function lineClamp(lines: number): React.CSSProperties {
  return {
    display: "-webkit-box",
    WebkitBoxOrient: "vertical",
    WebkitLineClamp: lines,
    overflow: "hidden",
  } as React.CSSProperties;
}

export function SectionSummarySlide({
  sectionName,
  categoryName,
  quarter,
  initiatives,
  summary = null,
  summaryState = "idle",
}: Props) {
  const counts = countByStatus(initiatives);
  const groups = groupPillarInitiatives(findCategoryByName(categoryName), initiatives);
  const narratives = new Map(summary?.initiatives.map((n) => [n.id, n]) ?? []);
  const flaggedGroups = collectFlaggedMethods(initiatives);
  const markers = flaggedMarkerIndex(flaggedGroups);
  const byId = new Map(initiatives.map((i) => [i.id, i]));

  const { slideRef, footerRef, outerRef, innerRef, fontSize, settled, overflow } = useFitScale(
    1080,
    72,
    `${categoryName}:${initiatives.length}:${flaggedGroups.length}:${summaryState}`,
    40,
    { continuous: true, minFontSize: 11, bottomGutter: 8 },
  );

  return (
    <div
      ref={slideRef}
      className="relative bg-white text-black"
      style={{ width: 1920, height: 1080, fontFamily: "var(--font-sans)" }}
      data-slide-fit={settled ? "settled" : "measuring"}
      data-slide-overflow={Math.round(overflow)}
    >
      <SlideHeaderBar />

      {/* Top band */}
      <div className="flex items-center justify-between gap-6 px-16 pt-5">
        <p className="text-sm font-bold uppercase tracking-[0.18em]" style={{ color: "#046A38" }}>
          Pillar Scorecard
        </p>
        <div className="flex items-center gap-6">
          <span
            className="rounded-full px-5 py-2 text-base font-bold uppercase tracking-widest"
            style={{ background: "#046A38", color: "#FFFFFF" }}
          >
            {categoryName}
          </span>
          <span className="text-base font-semibold text-neutral-500">{quarter}</span>
        </div>
      </div>

      <div className="mt-2 flex items-end justify-between gap-10 px-16">
        <div className="min-w-0 flex-1">
          <h1 className="text-5xl font-black leading-tight tracking-tight">{sectionName}</h1>
        </div>

        <div className="flex shrink-0 items-end gap-8">
          <div className="text-center leading-none">
            <div className="text-3xl font-black">{counts.total}</div>
            <div className="mt-1 text-[11px] font-bold uppercase tracking-wider text-neutral-600">
              Initiatives
            </div>
          </div>
          {COUNT_ORDER.map((status) => (
            <div key={status} className="text-center leading-none">
              <div className="flex items-center justify-center gap-2">
                <StatusIcon status={status} size={26} />
                <span className="text-2xl font-black">{counts[status]}</span>
              </div>
              <div className="mt-1 text-[11px] font-bold uppercase tracking-wider text-neutral-600">
                {STATUS_META[status].label}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Body: portfolio + attention cards */}
      <div ref={outerRef} className="overflow-hidden px-16 pt-4">
        <div
          ref={innerRef}
          className="grid grid-cols-1 items-start gap-10 lg:grid-cols-[0.85fr_1fr]"
          style={{ fontSize }}
        >
          {/* Initiative portfolio */}
          <div>
            <h3
              className="mb-[0.5em] whitespace-nowrap border-b-2 border-black/80 pb-[0.3em] font-black uppercase tracking-[0.14em]"
              style={{ color: "#046A38", fontSize: "min(1.02em, 22px)" }}
            >
              Initiative Portfolio
            </h3>

            {counts.total === 0 ? (
              <p className="text-neutral-500">No initiatives in this pillar yet.</p>
            ) : (
              <div className="space-y-[0.7em]">
                {groups.map((group) => (
                  <div key={group.subgroup ?? "all"}>
                    {group.subgroup && (
                      <p className="mb-[0.3em] text-[0.68em] font-bold uppercase tracking-[0.16em] text-neutral-500">
                        {group.subgroup}
                      </p>
                    )}
                    <ul>
                      {group.initiatives.map((initiative) => {
                        const link = markers.get(initiative.id);
                        const accent = link?.color.solid ?? "#4A4A4A";
                        const rail = isException(initiative.overallStatus) ? accent : ON_TRACK_RAIL;
                        const code = displayCode(initiative.code, initiative.codeNumber);
                        return (
                          <li
                            key={initiative.id}
                            className="relative border-b border-black/10 py-[0.45em]"
                            style={
                              link
                                ? {
                                    background: link.color.tint,
                                    boxShadow: `inset 0.28em 0 0 0 ${rail}`,
                                    marginLeft: "-0.83em",
                                    paddingLeft: "0.83em",
                                    paddingRight: "0.55em",
                                    borderTopRightRadius: 4,
                                    borderBottomRightRadius: 4,
                                  }
                                : undefined
                            }
                          >
                            <div className="flex items-center gap-[0.6em]">
                              <StatusIcon
                                status={initiative.overallStatus}
                                size={Math.round(fontSize * 0.95)}
                              />

                              <span
                                className="shrink-0 rounded-[4px] border px-[0.5em] py-[0.12em] text-[0.78em] font-black uppercase tracking-wider"
                                style={
                                  link
                                    ? { borderColor: accent, color: "#FFFFFF", background: accent }
                                    : { borderColor: "rgba(0,0,0,0.18)", color: "#404040" }
                                }
                              >
                                {code}
                              </span>
                              <span
                                className={
                                  link
                                    ? "min-w-0 flex-1 font-black leading-snug"
                                    : "min-w-0 flex-1 leading-snug"
                                }
                              >
                                {stripRichText(initiative.title)}
                              </span>
                              {link && (link.atRisk > 0 || link.stopped > 0) && (
                                <span className="flex shrink-0 flex-col items-end gap-[0.15em]">
                                  {METHOD_TALLY_ORDER.map((status) => {
                                    const tally = status === "at_risk" ? link.atRisk : link.stopped;
                                    if (tally === 0) return null;
                                    const noun = tally === 1 ? "method" : "methods";
                                    const label = `${tally} ${noun} ${STATUS_META[status].label.toLowerCase()}`;
                                    return (
                                      <span
                                        key={status}
                                        className="flex items-center gap-[0.35em] whitespace-nowrap text-right text-[0.74em] font-black uppercase tracking-wider"
                                        style={{ color: METHOD_TALLY_COLOR[status] }}
                                      >
                                        <StatusIcon
                                          status={status}
                                          size={Math.round(fontSize * 0.72)}
                                          title={label}
                                        />
                                        <span>{label}</span>
                                      </span>
                                    );
                                  })}
                                </span>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Areas requiring attention: flagged Methods rows, stored data only */}
          <div>
            <h3
              className="mb-[0.5em] whitespace-nowrap border-b-2 border-black/80 pb-[0.3em] font-black uppercase tracking-[0.14em]"
              style={{ color: "#046A38", fontSize: "min(1.02em, 22px)" }}
            >
              Areas Requiring Attention
            </h3>

            {flaggedGroups.length === 0 ? (
              <p className="leading-snug text-neutral-500">
                No methods currently flagged at risk or stopped.
              </p>
            ) : (
              <ul className="space-y-[0.7em]">
                {flaggedGroups.map((group) => {
                  const accent = group.color.solid;
                  const rail = isException(group.status) ? accent : ON_TRACK_RAIL;
                  const initiative = byId.get(group.initiativeId);
                  const narrative = narratives.get(group.initiativeId);
                  const currentStatus =
                    narrative?.progressSummary ||
                    (initiative ? fallbackProgress(initiative) : FALLBACK_PROGRESS);
                  const why = narrative?.attentionSummary ?? "";
                  return (
                    <li
                      key={group.initiativeId}
                      className="rounded-[6px] border"
                      style={{
                        background: group.color.tint,
                        borderColor: accent,
                        borderLeftColor: rail,
                        borderLeftWidth: "0.3em",
                        padding: "0.55em 0.7em",
                      }}
                    >
                      <div className="flex items-baseline gap-[0.6em]">
                        <span
                          className="shrink-0 rounded-[4px] px-[0.5em] py-[0.12em] text-[0.78em] font-black uppercase tracking-wider"
                          style={{ background: accent, color: "#FFFFFF" }}
                        >
                          {group.code}
                        </span>
                        <span className="min-w-0 font-black leading-snug text-black">
                          {group.title}
                        </span>
                      </div>

                      <p className="mt-[0.35em] leading-snug" style={lineClamp(3)}>
                        <span className="font-black" style={{ color: accent }}>
                          Current status:{" "}
                        </span>
                        <span className="text-neutral-800">{currentStatus}</span>
                      </p>

                      {why && (
                        <p className="mt-[0.3em] leading-snug" style={lineClamp(3)}>
                          <span className="font-black" style={{ color: accent }}>
                            Why attention is required:{" "}
                          </span>
                          <span className="text-neutral-800">{why}</span>
                        </p>
                      )}

                      <p
                        className="mt-[0.45em] font-black uppercase tracking-[0.14em]"
                        style={{ color: accent, fontSize: "min(0.78em, 18px)" }}
                      >
                        Methods
                      </p>
                      <ul className="mt-[0.25em] space-y-[0.3em]">
                        {group.methods.map((method, index) => (
                          <li
                            key={method.id}
                            className="flex items-start gap-[0.55em] leading-snug"
                          >
                            <span
                              className="mt-[0.12em] grid shrink-0 place-items-center rounded-full text-[0.7em] font-black text-white"
                              style={{
                                background: accent,
                                width: "1.55em",
                                height: "1.55em",
                              }}
                            >
                              {index + 1}
                            </span>
                            <span className="min-w-0 flex-1" style={lineClamp(2)}>
                              {method.description}
                            </span>
                            {method.timing && (
                              <span
                                className="shrink-0 text-right tabular-nums"
                                style={method.timingAlert ? { color: "#C81E1E" } : undefined}
                              >
                                {method.timing}
                              </span>
                            )}
                          </li>
                        ))}
                      </ul>
                    </li>
                  );
                })}
              </ul>
            )}
            {summary?.dataQualityNote && (
              <p className="mt-6 text-[0.8em] leading-snug text-neutral-500">
                {summary.dataQualityNote}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Footer */}
      <div
        ref={footerRef}
        className="absolute bottom-0 left-0 right-0 grid grid-cols-3 items-center px-16 py-4 text-sm font-semibold"
        style={{ background: "#000", color: "#fff" }}
      >
        <span className="text-white/70">{copyrightLine(quarter)}</span>
        <span className="text-center uppercase tracking-widest text-white/70">
          WW LE Review · {quarter}
        </span>
        <span aria-hidden />
      </div>
    </div>
  );
}
