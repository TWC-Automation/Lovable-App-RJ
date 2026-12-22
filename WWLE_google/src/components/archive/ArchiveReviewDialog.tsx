import { useEffect, useMemo, useState } from "react";
import { preventCloseFromZoomOverlay } from "@/lib/zoom-overlay";
import { ChevronLeft, ChevronRight, Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { ScaledSlide } from "@/components/slide/ScaledSlide";
import { SectionDividerSlide } from "@/components/slide/SectionDividerSlide";
import { SectionSummarySlide } from "@/components/slide/SectionSummarySlide";
import { InitiativeSlide } from "@/components/slide/InitiativeSlide";
import { KpiZoomOverlay } from "@/components/slide/KpiZoomOverlay";
import { CATEGORIES, type Initiative } from "@/lib/initiatives/model";
import { exportSlidesToPdf } from "@/lib/exportSlidesPdf";
import { cn } from "@/lib/utils";
import type { KpiImageRow } from "@/lib/kpiImages";
import { clearKpiImageOverride, setKpiImageOverride } from "@/lib/kpi-image-override";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  quarter: number;
  year: number;
  initiatives: Initiative[];
  /**
   * Charts saved with the quarter. Omit to show live charts (draft previews);
   * null means the quarter saved no charts, so none are shown.
   */
  kpiImages?: KpiImageRow[] | null;
}

type Entry =
  | { kind: "divider"; id: string; sectionName: string }
  | {
      kind: "summary";
      id: string;
      sectionName: string;
      categoryName: string;
      initiatives: Initiative[];
    }
  | { kind: "initiative"; id: string; initiative: Initiative; initiativeIndex: number };

export function ArchiveReviewDialog({
  open,
  onOpenChange,
  quarter,
  year,
  initiatives,
  kpiImages,
}: Props) {
  const quarterLabel = `Q${quarter} ${year}`;
  const usesSavedCharts = kpiImages !== undefined;
  // Set during render so slide charts read the saved copy on their first load.
  if (open && usesSavedCharts) setKpiImageOverride(kpiImages);
  useEffect(() => {
    if (!open || !usesSavedCharts) return;
    return () => clearKpiImageOverride();
  }, [open, usesSavedCharts]);

  const entries: Entry[] = useMemo(() => {
    const out: Entry[] = [];
    let initiativeIndex = 0;
    for (const cat of CATEGORIES) {
      const items = initiatives.filter((i) => i.category === cat.id);
      if (items.length === 0) continue;
      out.push({ kind: "divider", id: `divider-${cat.id}`, sectionName: cat.name });
      out.push({
        kind: "summary",
        id: `summary-${cat.id}`,
        sectionName: cat.name,
        categoryName: cat.name,
        initiatives: items,
      });
      for (const i of items) {
        out.push({ kind: "initiative", id: i.id, initiative: i, initiativeIndex });
        initiativeIndex += 1;
      }
    }
    return out;
  }, [initiatives]);

  const total = entries.length;
  const initiativesTotal = initiatives.length;
  const [current, setCurrent] = useState(0);
  const [zoomedKpi, setZoomedKpi] = useState<{
    kpi: Initiative["kpis"][number];
    initiativeTitle: string;
    initiativeSlug: string;
  } | null>(null);
  const [exportProgress, setExportProgress] = useState<{ current: number; total: number } | null>(
    null,
  );
  const isExporting = exportProgress !== null;

  useEffect(() => {
    if (open) setCurrent(0);
  }, [open]);

  const go = (n: number) => setCurrent(Math.max(0, Math.min(total - 1, n)));
  const entry = entries[current];

  useEffect(() => {
    setZoomedKpi(null);
  }, [current]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (zoomedKpi) return;
      if (e.key === "ArrowRight" || e.key === " ") {
        e.preventDefault();
        setCurrent((c) => Math.min(total - 1, c + 1));
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setCurrent((c) => Math.max(0, c - 1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, zoomedKpi, total]);

  const handleExport = async () => {
    if (isExporting) return;
    setExportProgress({ current: 0, total: 0 });
    try {
      await exportSlidesToPdf({
        quarter,
        year,
        initiatives,
        onProgress: (p) => setExportProgress(p),
      });
      toast.success(`Exported ${quarterLabel} archive to PDF`);
    } catch (err) {
      console.error(err);
      toast.error(err instanceof Error ? err.message : "Failed to export PDF");
    } finally {
      setExportProgress(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent onPointerDownOutside={preventCloseFromZoomOverlay} onInteractOutside={preventCloseFromZoomOverlay} className="flex h-[95vh] w-[95vw] max-w-none flex-col gap-0 overflow-hidden border-white/10 bg-neutral-900 p-0 text-white sm:rounded-lg [&>button]:text-white/70 [&>button]:hover:text-white">
        {/* Header */}
        <div className="flex h-12 shrink-0 items-center justify-between border-b border-white/10 bg-black px-4">
          <span className="text-xs font-semibold uppercase tracking-widest text-white/60">
            {quarterLabel} — Archived
            {kpiImages === null && (
              <span className="ml-3 normal-case tracking-normal text-white/50">
                Charts were not saved for this quarter.
              </span>
            )}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExport}
              disabled={isExporting}
              className="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-semibold text-white/80 hover:bg-white/10 disabled:opacity-60"
            >
              {isExporting ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  {exportProgress && exportProgress.total > 0
                    ? `Exporting ${exportProgress.current}/${exportProgress.total}…`
                    : "Preparing…"}
                </>
              ) : (
                <>
                  <Download size={14} /> Export PDF
                </>
              )}
            </button>
            <div className="w-8" />
          </div>
        </div>

        {/* Slide */}
        <div className="min-h-0 flex-1 p-4">
          {entry ? (
            <ScaledSlide className="h-full w-full" background="#0a0a0a">
              {entry.kind === "divider" ? (
                <SectionDividerSlide sectionName={entry.sectionName} quarter={quarterLabel} />
              ) : entry.kind === "summary" ? (
                <SectionSummarySlide
                  sectionName={entry.sectionName}
                  categoryName={entry.categoryName}
                  quarter={quarterLabel}
                  initiatives={entry.initiatives}
                />
              ) : (
                <InitiativeSlide
                  initiative={entry.initiative}
                  index={entry.initiativeIndex}
                  total={initiativesTotal}
                  quarterLabel={quarterLabel}
                  onExpandKpi={(kpi) =>
                    setZoomedKpi({
                      kpi,
                      initiativeTitle: entry.initiative.title,
                      initiativeSlug: entry.initiative.slug,
                    })
                  }
                />
              )}
            </ScaledSlide>
          ) : (
            <div className="flex h-full items-center justify-center text-white/60">
              No slides in snapshot.
            </div>
          )}
        </div>

        {/* Nav */}
        <div className="shrink-0 border-t border-white/10 bg-black">
          <div className="flex items-center gap-3 px-4 py-3">
            <button
              onClick={() => go(current - 1)}
              disabled={current === 0}
              className="rounded-md border border-white/15 p-2 text-white/80 hover:bg-white/10 disabled:opacity-30"
            >
              <ChevronLeft size={16} />
            </button>
            <div className="flex flex-1 items-center justify-center text-xs font-semibold text-white/60">
              {total > 0 ? `${current + 1} / ${total}` : "—"}
            </div>
            <button
              onClick={() => go(current + 1)}
              disabled={current >= total - 1}
              className={cn(
                "rounded-md border border-white/15 p-2 text-white/80 hover:bg-white/10 disabled:opacity-30",
              )}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

        {zoomedKpi && (
          <KpiZoomOverlay
            kpi={zoomedKpi.kpi}
            initiativeTitle={zoomedKpi.initiativeTitle}
            initiativeSlug={zoomedKpi.initiativeSlug}
            onClose={() => setZoomedKpi(null)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
