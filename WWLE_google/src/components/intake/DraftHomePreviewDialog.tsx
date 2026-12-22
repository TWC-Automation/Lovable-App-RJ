import { useState } from "react";
import { preventCloseFromZoomOverlay } from "@/lib/zoom-overlay";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { HomeInitiativesView } from "@/components/home/HomeInitiativesView";
import { ArchiveReviewDialog } from "@/components/archive/ArchiveReviewDialog";
import type { Initiative } from "@/lib/initiatives/model";
import { cn } from "@/lib/utils";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  targetYear: number;
  initiatives: Initiative[];
}

/**
 * Shows the saved draft year the way the site will show it: the home page
 * layout by default, with the presenter slides one click away.
 */
export function DraftHomePreviewDialog({ open, onOpenChange, targetYear, initiatives }: Props) {
  const [view, setView] = useState<"home" | "slides">("home");
  const slidesOpen = open && view === "slides";

  return (
    <>
      <Dialog open={open && view === "home"} onOpenChange={onOpenChange}>
        <DialogContent onPointerDownOutside={preventCloseFromZoomOverlay} onInteractOutside={preventCloseFromZoomOverlay} className="flex h-[95vh] w-[95vw] max-w-none flex-col gap-0 overflow-hidden p-0 sm:rounded-lg">
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border px-6 py-4">
            <div>
              <DialogTitle className="text-lg font-black">
                {targetYear} draft — home page preview
              </DialogTitle>
              <p className="mt-1 text-xs text-muted-foreground">
                Exactly how these initiatives will appear on the home page once published.
              </p>
            </div>
            <div className="mr-8 inline-flex overflow-hidden rounded-md border border-border">
              {(["home", "slides"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setView(v)}
                  className={cn(
                    "px-3 py-1.5 text-xs font-bold transition",
                    view === v
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-muted",
                  )}
                >
                  {v === "home" ? "Home view" : "Slides"}
                </button>
              ))}
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto bg-background px-6 py-8">
            {initiatives.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No drafts yet — add sheets to see the {targetYear} home page.
              </p>
            ) : (
              <div className="mx-auto max-w-[1400px] space-y-12">
                <HomeInitiativesView initiatives={initiatives} linkTiles={false} />
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <ArchiveReviewDialog
        open={slidesOpen}
        onOpenChange={(next) => {
          if (!next) setView("home");
        }}
        quarter={1}
        year={targetYear}
        initiatives={initiatives}
      />
    </>
  );
}
