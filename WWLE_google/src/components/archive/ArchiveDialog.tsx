import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Archive as ArchiveIcon, Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { listArchivedQuarters, getArchivedQuarter } from "@/lib/archive.functions";
import type { Initiative } from "@/lib/initiatives/model";
import { ArchivedPdfDialog } from "@/components/archive/ArchivedPdfDialog";
import type { KpiImageRow } from "@/lib/kpiImages";
import { snapshotEntriesToRows } from "@/lib/kpi-image-override";
import { toast } from "sonner";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ArchiveDialog({ open, onOpenChange }: Props) {
  const listFn = useServerFn(listArchivedQuarters);
  const getFn = useServerFn(getArchivedQuarter);

  const { data, isLoading, error } = useQuery({
    queryKey: ["archived_quarters"],
    queryFn: () => listFn(),
    enabled: open,
  });

  const [review, setReview] = useState<{
    archiveId: string;
    includeSummaries: boolean;
    quarter: number;
    year: number;
    initiatives: Initiative[];
    kpiImages: KpiImageRow[] | null;
  } | null>(null);
  const [loadingId, setLoadingId] = useState<string | null>(null);

  const openReview = async (id: string, quarter: number, year: number) => {
    setLoadingId(id);
    try {
      const result = await getFn({ data: { id } });
      const snap = result.snapshot as {
        initiatives?: unknown;
        kpiImages?: unknown;
        includeSummaries?: boolean;
      } | null;
      const initiatives = (snap?.initiatives ?? []) as Initiative[];
      if (!Array.isArray(initiatives) || initiatives.length === 0) {
        toast.error("No snapshot available for this quarter.");
        return;
      }
      setReview({
        archiveId: id,
        quarter,
        year,
        initiatives,
        kpiImages: snapshotEntriesToRows(snap?.kpiImages),
        includeSummaries: snap?.includeSummaries ?? true,
      });
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load archived quarter");
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ArchiveIcon size={18} /> Archived Quarters
            </DialogTitle>
          </DialogHeader>
          <div className="mt-2">
            {isLoading && (
              <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
                <Loader2 size={14} className="animate-spin" /> Loading…
              </div>
            )}
            {error && (
              <div className="py-6 text-sm text-destructive">
                {error instanceof Error ? error.message : "Failed to load archive"}
              </div>
            )}
            {!isLoading && !error && (data?.length ?? 0) === 0 && (
              <div className="py-6 text-sm text-muted-foreground">
                No quarters have been locked yet.
              </div>
            )}
            <ul className="divide-y divide-border">
              {(data ?? []).map((row) => {
                const disabled = !row.hasSnapshot || loadingId === row.id;
                return (
                  <li key={row.id}>
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => openReview(row.id, row.quarter, row.year)}
                      title={
                        row.hasSnapshot ? "Review this locked quarter" : "No snapshot available"
                      }
                      className="flex w-full items-center justify-between gap-3 rounded-md px-3 py-3 text-left transition hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <div className="flex flex-col">
                        <span className="text-sm font-semibold text-foreground">
                          Q{row.quarter} {row.year}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          Locked {new Date(row.lockedAt).toLocaleDateString()}{" "}
                          {new Date(row.lockedAt).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        {!row.hasSnapshot && (
                          <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                            No snapshot
                          </span>
                        )}
                        {loadingId === row.id && <Loader2 size={14} className="animate-spin" />}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </DialogContent>
      </Dialog>

      {review && (
        <ArchivedPdfDialog
          open={!!review}
          onOpenChange={(o: boolean) => {
            if (!o) setReview(null);
          }}
          archiveId={review.archiveId}
          includeSummaries={review.includeSummaries}
          quarter={review.quarter}
          year={review.year}
          initiatives={review.initiatives}
          kpiImages={review.kpiImages}
        />
      )}
    </>
  );
}
