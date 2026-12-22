import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

interface Props {
  open: boolean;
  loading: boolean;
  /** AI-read title, or null when nothing could be read. */
  suggestion: string | null;
  /** Explanation shown when no title could be read. */
  note: string | null;
  onUse: (title: string) => void;
  onSkip: () => void;
}

/** Post-upload prompt offering an AI-suggested KPI title the user can edit. */
export function SuggestTitleDialog({ open, loading, suggestion, note, onUse, onSkip }: Props) {
  const [value, setValue] = useState("");

  useEffect(() => {
    if (open) setValue(suggestion ?? "");
  }, [open, suggestion]);

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? undefined : onSkip())}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Suggested KPI Title</DialogTitle>
          <DialogDescription>
            {loading
              ? "Reading a title from the chart image…"
              : suggestion
                ? "Review or edit the suggested title before using it."
                : (note ?? "No title could be read from this image — type one or skip.")}
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
            <Loader2 className="animate-spin" size={16} /> Analyzing chart…
          </div>
        ) : (
          <Input
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="e.g. Physical Activity / Min. Per Day"
            autoFocus
            spellCheck
          />
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onSkip}>
            Skip
          </Button>
          <Button
            type="button"
            onClick={() => onUse(value.trim())}
            disabled={loading || value.trim().length === 0}
          >
            Use title
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
