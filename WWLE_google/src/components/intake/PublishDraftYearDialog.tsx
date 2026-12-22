import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  targetYear: number;
  firstPublish: boolean;
  added: number;
  updated: number;
  skipped: number;
  /** Titles of drafts whose source photo has been deleted. */
  missingSourceTitles: string[];
  /** Closes the window and jumps to the missing-pictures box. */
  onFixMissing: () => void;
  pending: boolean;
  onConfirm: (confirmYear: string) => void;
}

/**
 * Confirms publishing the draft year. The admin types the year so a replacing
 * first publish cannot happen by a stray click.
 */
export function PublishDraftYearDialog({
  open,
  onOpenChange,
  targetYear,
  firstPublish,
  added,
  updated,
  skipped,
  missingSourceTitles,
  onFixMissing,
  pending,
  onConfirm,
}: Props) {
  const [typed, setTyped] = useState("");

  useEffect(() => {
    if (open) setTyped("");
  }, [open]);

  const matches = typed.trim() === String(targetYear);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {firstPublish ? `Publish ${targetYear} initiatives` : `Update the live ${targetYear} initiatives`}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3 text-sm">
          <ul className="space-y-1">
            <li>
              <span className="font-bold">{added}</span> new initiative{added === 1 ? "" : "s"} will
              be added to the home page.
            </li>
            <li>
              <span className="font-bold">{updated}</span> already published draft
              {updated === 1 ? "" : "s"} will be updated in place.
            </li>
            {skipped > 0 && (
              <li className="text-amber-700 dark:text-amber-300">
                <span className="font-bold">{skipped}</span> draft{skipped === 1 ? "" : "s"} will be
                skipped because {skipped === 1 ? "it still needs" : "they still need"} a title, a
                pillar or a review of highlighted text.
              </li>
            )}
          </ul>

          {missingSourceTitles.length > 0 && (
            <div className="rounded-md border border-amber-500/50 bg-amber-500/10 p-3 text-amber-800 dark:text-amber-200">
              <p className="font-bold">
                {missingSourceTitles.length} draft{missingSourceTitles.length === 1 ? " has" : "s have"} a
                missing source picture
              </p>
              <ul className="mt-1 list-disc pl-5">
                {missingSourceTitles.map((t, i) => (
                  <li key={`${t}-${i}`}>{t}</li>
                ))}
              </ul>
              <p className="mt-1">
                Those pages will be blank in the source photo export. Upload them first, or publish
                anyway.
              </p>
              <button
                type="button"
                onClick={onFixMissing}
                className="mt-2 rounded-md bg-foreground px-3 py-1.5 text-xs font-bold text-background hover:opacity-90"
              >
                Fix now
              </button>
            </div>
          )}

          {firstPublish ? (
            <p className="rounded-md border border-border bg-muted/50 p-3">
              This is the first publish for {targetYear}. Everything currently on the home page is
              saved to the archive first, then replaced. Site admins can view or restore the previous
              year at any time from Manage Users.
            </p>
          ) : (
            <p className="rounded-md border border-border bg-muted/50 p-3">
              {targetYear} is already live. Only the initiatives above change — quarterly progress,
              statuses and KPI charts on other initiatives stay as they are.
            </p>
          )}

          <label className="block space-y-1.5">
            <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
              Type {targetYear} to confirm
            </span>
            <input
              type="text"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/30"
            />
          </label>
        </div>

        <div className="mt-2 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="rounded-md border border-border px-3 py-2 text-sm font-semibold hover:bg-muted"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!matches || pending}
            onClick={() => onConfirm(typed.trim())}
            className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-bold text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {pending && <Loader2 size={14} className="animate-spin" />}
            {firstPublish ? "Publish" : "Republish"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
