import { cn } from "@/lib/utils";

export type Status = "on_track" | "complete" | "at_risk" | "stopped";

/**
 * A Methods / Next Actions row can also have no status at all (shown blank). The overall
 * initiative status always has one of the four real values.
 */
export type RowStatus = Status | "none";

export const NO_STATUS_LABEL = "No status";

export const STATUS_META: Record<Status, { label: string; description: string }> = {
  on_track: { label: "On Track", description: "Progressing as planned" },
  complete: { label: "Complete", description: "Initiative complete" },
  at_risk: { label: "At Risk", description: "Help needed" },
  stopped: { label: "Stopped", description: "Urgent" },
};

export const ALL_STATUSES: Status[] = ["on_track", "complete", "at_risk", "stopped"];

interface Props {
  status: Status;
  size?: number;
  className?: string;
  title?: string;
}

export function StatusIcon({ status, size = 24, className, title }: Props) {
  const stroke = {
    on_track: "var(--color-status-on-track)",
    complete: "var(--color-status-complete)",
    at_risk: "var(--color-status-at-risk)",
    stopped: "var(--color-status-stopped)",
  }[status];

  // Stroke width is in viewBox units (24), so a constant keeps the visual
  // thickness identical regardless of rendered size — matching the picker.
  const sw = 2;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      role="img"
      aria-label={title ?? STATUS_META[status].label}
      className={cn("inline-block shrink-0", className)}
    >
      <title>{title ?? STATUS_META[status].label}</title>
      {status === "on_track" && <circle cx="12" cy="12" r="9" stroke={stroke} strokeWidth={sw} />}
      {status === "complete" && (
        <>
          <circle cx="12" cy="12" r="9" stroke={stroke} strokeWidth={sw} />
          <line
            x1="5.5"
            y1="18.5"
            x2="18.5"
            y2="5.5"
            stroke={stroke}
            strokeWidth={sw}
            strokeLinecap="round"
          />
        </>
      )}
      {status === "at_risk" && (
        <polygon
          points="12,3 22,20.5 2,20.5"
          stroke={stroke}
          strokeWidth={sw}
          strokeLinejoin="round"
          fill="none"
        />
      )}
      {status === "stopped" && (
        <>
          <line
            x1="5"
            y1="5"
            x2="19"
            y2="19"
            stroke={stroke}
            strokeWidth={sw + 0.5}
            strokeLinecap="round"
          />
          <line
            x1="19"
            y1="5"
            x2="5"
            y2="19"
            stroke={stroke}
            strokeWidth={sw + 0.5}
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  );
}

/** Picker button for "no status": a dashed, empty circle (the row stays blank on slides). */
export function NoStatusIcon({ size = 24, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      role="img"
      aria-label={NO_STATUS_LABEL}
      className={cn("inline-block shrink-0 text-muted-foreground", className)}
    >
      <title>{NO_STATUS_LABEL}</title>
      <circle
        cx="12"
        cy="12"
        r="9"
        stroke="currentColor"
        strokeWidth={2}
        strokeDasharray="3 3"
      />
    </svg>
  );
}

interface PickerProps {
  value: Status;
  onChange: (s: Status) => void;
  size?: "sm" | "md";
}

export function StatusPicker({ value, onChange, size = "md" }: PickerProps) {
  const activeBg: Record<Status, string> = {
    on_track: "color-mix(in oklab, var(--color-status-on-track) 22%, transparent)",
    complete: "color-mix(in oklab, var(--color-status-complete) 22%, transparent)",
    at_risk: "color-mix(in oklab, var(--color-status-at-risk) 20%, transparent)",
    stopped: "color-mix(in oklab, var(--color-status-stopped) 20%, transparent)",
  };
  return (
    <div
      role="radiogroup"
      className="inline-flex items-center gap-1 rounded-md border border-border bg-background p-1"
    >
      {ALL_STATUSES.map((s) => {
        const active = value === s;
        return (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(s)}
            style={active ? { backgroundColor: activeBg[s] } : undefined}
            className={cn(
              "flex items-center gap-1.5 rounded px-2 py-1 text-xs font-semibold transition",
              active ? "text-foreground" : "text-muted-foreground hover:bg-muted",
            )}
            title={STATUS_META[s].label}
          >
            <StatusIcon status={s} size={size === "sm" ? 14 : 18} />
            <span>{STATUS_META[s].label}</span>
          </button>
        );
      })}
    </div>
  );
}
