import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export interface RevertTarget {
  id: string;
  quarter: number;
  year: number;
  /** "archive" = locked quarter snapshot, "draft" = pre-revert safety copy. */
  source: "archive" | "draft";
  initiativesCount?: number;
  hasImages?: boolean;
}

interface Props {
  target: RevertTarget | null;
  currentLabel: string;
  pending: boolean;
  onCancel: () => void;
  onConfirm: (target: RevertTarget, confirmQuarterLabel: string) => void;
}

/**
 * Three-step confirmation for a destructive content rollback:
 * impact -> what gets discarded -> type the quarter label.
 */
export function RevertQuarterDialog({ target, currentLabel, pending, onCancel, onConfirm }: Props) {
  const [step, setStep] = useState(1);
  const [typed, setTyped] = useState("");

  const label = target ? `Q${target.quarter} ${target.year}` : "";
  const close = () => {
    setStep(1);
    setTyped("");
    onCancel();
  };

  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && close()}>
      <DialogContent className="sm:max-w-[520px]">
        {target && (
          <>
            <DialogHeader>
              <DialogTitle>
                {target.source === "draft" ? "Restore saved state" : "Revert to"} {label}
              </DialogTitle>
              <DialogDescription>Step {step} of 3</DialogDescription>
            </DialogHeader>

            {step === 1 && (
              <div className="space-y-3 text-sm">
                <p>
                  Every initiative will be rewritten with the content captured for{" "}
                  <strong>{label}</strong>. Titles, statuses, background, goals, current results,
                  methods, next actions and KPI chart selections all revert.
                </p>
                <p className="text-muted-foreground">
                  Before anything changes, the current state of {currentLabel} is saved as a
                  restorable copy, so this can be undone.
                </p>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-3 text-sm">
                <p className="font-semibold">What happens to current content</p>
                <ul className="list-disc space-y-1.5 pl-5">
                  <li>
                    All edits made since {label} was captured are replaced
                    {target.initiativesCount
                      ? ` across ${target.initiativesCount} initiatives`
                      : ""}
                    .
                  </li>
                  <li>Initiatives created after {label} are deleted from the live view.</li>
                  {target.source === "archive" && (
                    <li>
                      The {label} archive entry and any newer locked quarters are removed so the
                      quarter can be locked again.
                    </li>
                  )}
                  <li>KPI chart images revert to the versions selected at that time.</li>
                </ul>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-3 text-sm">
                <p>
                  Type <strong>{label}</strong> to confirm.
                </p>
                <input
                  value={typed}
                  autoFocus
                  onChange={(e) => setTyped(e.target.value)}
                  placeholder={label}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/30"
                />
              </div>
            )}

            <DialogFooter>
              <button
                type="button"
                onClick={close}
                className="rounded-md border border-border px-3 py-2 text-xs font-semibold hover:bg-muted"
              >
                Cancel
              </button>
              {step < 3 ? (
                <button
                  type="button"
                  onClick={() => setStep(step + 1)}
                  className="rounded-md bg-primary px-3 py-2 text-xs font-bold text-primary-foreground hover:bg-accent"
                >
                  Continue
                </button>
              ) : (
                <button
                  type="button"
                  disabled={typed.trim() !== label || pending}
                  onClick={() => onConfirm(target, label)}
                  className="rounded-md bg-destructive px-3 py-2 text-xs font-bold text-destructive-foreground disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {pending ? "Restoring…" : "Restore content"}
                </button>
              )}
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
