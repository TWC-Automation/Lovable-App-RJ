import { useRef, useState } from "react";
import { CalendarIcon } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { formatTiming, isFreeTextTiming, parseTiming } from "@/lib/timing";
import { cn } from "@/lib/utils";

interface Props {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  /** Renders the value in red to flag an at-risk date. */
  alert?: boolean;
  /** Control rendered directly to the right of the field (the red "A" toggle). */
  trailing?: React.ReactNode;
}

/**
 * Timing cell for the Methods / Next Actions tables. A calendar popover is the
 * primary input; a text fallback keeps non-date entries such as "Ongoing"
 * possible. The stored value stays a plain `M/D` (or free text) string.
 */
export function TimingField({ value, onChange, disabled, alert, trailing }: Props) {
  const [open, setOpen] = useState(false);
  const [textMode, setTextMode] = useState(() => isFreeTextTiming(value));
  const textRef = useRef<HTMLInputElement | null>(null);
  const selected = parseTiming(value) ?? undefined;

  const valueClass = cn("text-sm", alert && "font-semibold text-destructive");

  if (disabled) {
    return (
      <span className={valueClass}>{value.trim().length > 0 ? value : <span>&nbsp;</span>}</span>
    );
  }

  if (textMode) {
    return (
      <span className="flex items-center gap-1">
        <input
          ref={textRef}
          defaultValue={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="e.g. Ongoing"
          spellCheck={false}
          className={cn(
            "w-24 rounded border border-transparent bg-transparent px-2 py-1 text-sm hover:border-border focus:border-primary focus:bg-background focus:outline-none focus:ring-1 focus:ring-primary/30",
            alert && "font-semibold text-destructive",
          )}
        />
        <button
          type="button"
          onClick={() => {
            setTextMode(false);
            setOpen(true);
          }}
          title="Use a date instead"
          aria-label="Use a date instead"
          className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <CalendarIcon size={14} />
        </button>
        {trailing}
      </span>
    );
  }

  return (
    <span className="flex items-center gap-1">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className={cn(
              "flex w-24 items-center gap-1 rounded border border-transparent px-2 py-1 text-left text-sm hover:border-border focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary/30",
              alert && "font-semibold text-destructive",
              value.trim().length === 0 && "text-muted-foreground",
            )}
          >
            <CalendarIcon size={13} className="shrink-0 opacity-60" />
            {value.trim().length > 0 ? value : "Set date"}
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-auto p-0">
          <Calendar
            mode="single"
            selected={selected}
            defaultMonth={selected}
            onSelect={(date) => {
              if (!date) return;
              onChange(formatTiming(date));
              setOpen(false);
            }}
            autoFocus
            className="pointer-events-auto p-3"
          />
          <div className="flex items-center justify-between gap-2 border-t border-border p-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setTextMode(true);
                setOpen(false);
              }}
            >
              Use text instead
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                onChange("");
                setOpen(false);
              }}
            >
              Clear
            </Button>
          </div>
        </PopoverContent>
      </Popover>
      {trailing}
    </span>
  );
}
