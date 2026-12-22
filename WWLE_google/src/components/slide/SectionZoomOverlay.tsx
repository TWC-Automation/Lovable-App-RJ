import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Plus, X } from "lucide-react";
import type { Initiative } from "@/lib/initiatives/model";
import { stripRichText } from "@/lib/richText";
import { addZoomPane, removeZoomPane, type ZoomPaneId } from "@/lib/zoom-panes";
import { KpiChart } from "./KpiChart";
import {
  SECTION_ZOOM_LABELS,
  SectionZoomContent,
  hasSectionContent,
  type SectionZoomId,
} from "./slideSections";

interface Props {
  initiative: Initiative;
  initialPane: ZoomPaneId;
  /** KPI shown in the KPI pane (defaults to the first KPI). */
  kpi?: Initiative["kpis"][number];
  onClose: () => void;
}

const MAX_FONT = 30;
const MIN_FONT = 12;
const SECTION_ORDER: SectionZoomId[] = ["context", "methods", "nextActions", "currentResults"];

function useIsSmall(): boolean {
  const [isSmall, setIsSmall] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(max-width: 1023px)");
    const update = () => setIsSmall(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return isSmall;
}

/** Full-screen zoom of one or two initiative slide sections, shown side by side. */
export function SectionZoomOverlay({ initiative, initialPane, kpi, onClose }: Props) {
  const isSmall = useIsSmall();
  const [panes, setPanes] = useState<ZoomPaneId[]>([initialPane]);
  const activeKpi = kpi ?? initiative.kpis[0];

  const labelFor = (p: ZoomPaneId) =>
    p === "kpi" ? (activeKpi?.name ? `KPI: ${activeKpi.name}` : "KPI") : SECTION_ZOOM_LABELS[p];

  const available: ZoomPaneId[] = [
    ...(activeKpi ? (["kpi"] as ZoomPaneId[]) : []),
    ...SECTION_ORDER.filter((s) => hasSectionContent(initiative, s)),
  ];

  const remove = (p: ZoomPaneId) => {
    const next = removeZoomPane(panes, p);
    if (next.length === 0) onClose();
    else setPanes(next);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.key === "Escape" ||
        e.key === "ArrowLeft" ||
        e.key === "ArrowRight" ||
        e.key === " " ||
        e.key === "z" ||
        e.key === "Z" ||
        ["1", "2", "3", "4"].includes(e.key)
      ) {
        e.preventDefault();
        e.stopPropagation();
        if (e.key === "Escape") onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  if (typeof document === "undefined") return null;
  const split = panes.length > 1;

  return createPortal(
    <div
      data-zoom-overlay=""
      onClick={onClose}
      className="pointer-events-auto fixed inset-0 z-[1000] flex items-center justify-center overflow-y-auto overscroll-contain bg-[#0a0a0a]/95 backdrop-blur-sm [@media(max-height:500px)]:items-start [@media(max-height:500px)]:py-2"
      style={{ animation: "section-zoom-fade 180ms ease-out both" }}
    >
      <style>{`
        @keyframes section-zoom-fade {
          from { opacity: 0; transform: scale(0.96); }
          to   { opacity: 1; transform: scale(1); }
        }
      `}</style>
      <button
        onClick={onClose}
        className="absolute right-3 top-3 z-10 flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white/80 hover:bg-white/10 lg:right-6 lg:top-6 lg:px-4 lg:py-2 lg:text-sm"
      >
        <X size={16} /> Close<span className="hidden lg:inline"> (Esc)</span>
      </button>
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-[92dvh] w-[94vw] max-w-[1800px] flex-col pt-8 lg:h-[90vh] lg:w-[92vw] lg:pt-0 [@media(max-height:500px)]:!h-auto"
      >
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#046A38] lg:text-base">
          {stripRichText(initiative.title)}
        </p>
        {available.length > 1 && (
          <div className="mb-3 mt-2 flex flex-wrap items-center gap-2 pr-24 lg:mb-4">
            <span className="text-xs font-semibold text-white/60 lg:text-sm">Add side by side:</span>
            {available
              .filter((p) => !panes.includes(p))
              .map((p) => (
                <button
                  key={p}
                  onClick={() => setPanes((cur) => addZoomPane(cur, p))}
                  className="flex items-center gap-1 rounded-full border border-white/20 bg-white/5 px-3 py-1 text-xs font-semibold text-white/85 hover:border-[#046A38] hover:bg-white/10 lg:text-sm"
                >
                  <Plus size={14} /> {p === "kpi" ? "KPI" : SECTION_ZOOM_LABELS[p]}
                </button>
              ))}
          </div>
        )}
        <div
          className={`flex min-h-0 flex-1 gap-4 ${split && isSmall ? "flex-col" : "flex-row"} [@media(max-height:500px)]:!flex-col [@media(max-height:500px)]:!flex-none`}
        >
          {panes.map((p) => (
            <ZoomPane
              key={p}
              pane={p}
              label={labelFor(p)}
              initiative={initiative}
              kpi={activeKpi}
              isSmall={isSmall}
              split={split}
              onRemove={split ? () => remove(p) : undefined}
            />
          ))}
        </div>
      </div>
    </div>,
    document.body,
  );
}

interface PaneProps {
  pane: ZoomPaneId;
  label: string;
  initiative: Initiative;
  kpi?: Initiative["kpis"][number];
  isSmall: boolean;
  split: boolean;
  onRemove?: () => void;
}

/** One zoom pane; text panes fit their font to the box once (no feedback loop). */
function ZoomPane({ pane, label, initiative, kpi, isSmall, split, onRemove }: PaneProps) {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const [fontSize, setFontSize] = useState(MAX_FONT);
  const isText = pane !== "kpi";

  const fit = useCallback(() => {
    const box = boxRef.current;
    const content = contentRef.current;
    if (!box || !content) return;
    const style = getComputedStyle(box);
    const avail = box.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
    if (avail <= 0) return;
    let lo = MIN_FONT;
    let hi = MAX_FONT;
    content.style.fontSize = `${hi}px`;
    if (content.scrollHeight <= avail) {
      setFontSize(hi);
      return;
    }
    while (hi - lo > 0.5) {
      const mid = (lo + hi) / 2;
      content.style.fontSize = `${mid}px`;
      if (content.scrollHeight <= avail) lo = mid;
      else hi = mid;
    }
    content.style.fontSize = `${lo}px`;
    setFontSize(lo);
  }, []);

  useLayoutEffect(() => {
    if (isSmall || !isText) return;
    fit();
  }, [fit, pane, initiative.id, isSmall, isText, split]);

  useEffect(() => {
    if (isSmall || !isText || typeof ResizeObserver === "undefined") return;
    const box = boxRef.current;
    if (!box) return;
    let lastW = box.clientWidth;
    let lastH = box.clientHeight;
    const ro = new ResizeObserver(() => {
      if (Math.abs(box.clientWidth - lastW) < 2 && Math.abs(box.clientHeight - lastH) < 2) return;
      lastW = box.clientWidth;
      lastH = box.clientHeight;
      fit();
    });
    ro.observe(box);
    return () => ro.disconnect();
  }, [fit, isSmall, isText]);

  const isTable = pane === "methods" || pane === "nextActions";

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col [@media(max-height:500px)]:!h-[85dvh] [@media(max-height:500px)]:!flex-none">
      <div className="mb-2 flex items-center justify-between gap-3 lg:mb-3">
        <h2
          className={`truncate font-black tracking-tight text-white ${
            split ? "text-xl lg:text-3xl" : "text-2xl lg:text-4xl"
          }`}
        >
          {label}
        </h2>
        {onRemove && (
          <button
            onClick={onRemove}
            aria-label={`Remove ${label}`}
            className="shrink-0 rounded-full border border-white/15 bg-white/5 p-1.5 text-white/70 hover:bg-white/10"
          >
            <X size={16} />
          </button>
        )}
      </div>
      <div
        ref={boxRef}
        className={`min-h-0 flex-1 rounded-lg ${
          isText ? "bg-white" : "flex items-center justify-center"
        } ${
          isSmall || !isText
            ? "overflow-auto overscroll-contain p-4"
            : split
              ? "overflow-hidden p-6"
              : "overflow-hidden p-10"
        }`}
      >
        {isText ? (
          <div
            ref={contentRef}
            className="text-black"
            style={{
              fontFamily: "var(--font-sans)",
              fontSize: isSmall ? 18 : fontSize,
              minWidth:
                isSmall && isTable && !split ? "calc(94vw - 2rem + 17.5em)" : isSmall && isTable ? "900px" : undefined,
            }}
          >
            <SectionZoomContent initiative={initiative} section={pane} />
          </div>
        ) : kpi ? (
          <div className="w-full">
            <KpiChart kpi={kpi} size="zoom" initiativeSlug={initiative.slug} />
          </div>
        ) : null}
      </div>
    </div>
  );
}
