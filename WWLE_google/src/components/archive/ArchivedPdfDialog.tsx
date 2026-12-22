import { useEffect, useState } from "react";
import { Download, ExternalLink, Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { getPresentationPdf, type ExportProgress } from "@/lib/exportSlidesPdf";
import type { Initiative } from "@/lib/initiatives/model";
import type { KpiImageRow } from "@/lib/kpiImages";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  archiveId: string;
  quarter: number;
  year: number;
  initiatives: Initiative[];
  kpiImages: KpiImageRow[] | null;
  includeSummaries?: boolean;
}

export function ArchivedPdfDialog({
  open,
  onOpenChange,
  archiveId,
  quarter,
  year,
  initiatives,
  kpiImages,
  includeSummaries = true,
}: Props) {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<ExportProgress>({ current: 0, total: 0 });
  const [attempt, setAttempt] = useState(0);
  const label = `Q${quarter} ${year}`;

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    let objectUrl: string | undefined;
    setUrl(null);
    setError(null);
    setProgress({ current: 0, total: 0 });
    void getPresentationPdf({
      archiveId,
      quarter,
      year,
      initiatives,
      kpiImages,
      includeSummaries,
      onProgress: (next) => {
        if (!cancelled) setProgress(next);
      },
    })
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch((reason: unknown) => {
        if (!cancelled)
          setError(
            reason instanceof Error ? reason.message : "Could not open the archived presentation.",
          );
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [open, archiveId, quarter, year, initiatives, kpiImages, includeSummaries, attempt]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[95vh] w-[95vw] max-w-none flex-col gap-0 p-0 sm:max-w-none">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 pr-12">
          <div>
            <DialogTitle className="text-sm">{label} — Archived presentation</DialogTitle>
            <DialogDescription className="mt-1 text-xs">
              The saved presentation for this quarter.
            </DialogDescription>
          </div>
          {url && (
            <div className="flex items-center gap-4 text-sm">
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 underline"
              >
                <ExternalLink size={14} /> Open PDF
              </a>
              <a
                href={url}
                download={`TWC-WW-LE-Update-Q${quarter}-${year}.pdf`}
                className="flex items-center gap-1 underline"
              >
                <Download size={14} /> Download PDF
              </a>
            </div>
          )}
        </div>
        {url ? (
          <iframe
            src={url}
            title={`${label} archived PDF`}
            className="min-h-0 w-full flex-1 border-0"
          />
        ) : error ? (
          <div
            role="alert"
            className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center"
          >
            <p>{error}</p>
            <button
              type="button"
              onClick={() => setAttempt((value) => value + 1)}
              className="rounded-md border px-4 py-2"
            >
              Retry
            </button>
          </div>
        ) : (
          <div
            role="status"
            className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center"
          >
            <Loader2 size={24} className="animate-spin" />
            <p>
              {progress.total > 1
                ? `Saving archived presentation: ${progress.current}/${progress.total} slides…`
                : "Opening archived presentation…"}
            </p>
            <p className="text-sm text-muted-foreground">
              If this quarter has no saved PDF yet, it is created once and saved for future visits.
            </p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
