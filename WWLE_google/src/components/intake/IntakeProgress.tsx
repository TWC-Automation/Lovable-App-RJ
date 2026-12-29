import { Loader2 } from "lucide-react";

interface Props {
  fileName: string;
  /** 0–100. */
  percent: number;
  message: string;
}

/** Determinate progress for a document read: moves only when real work has finished. */
export function IntakeProgress({ fileName, percent, message }: Props) {
  const value = Math.max(0, Math.min(100, Math.round(percent)));
  return (
    <div className="mt-4 rounded-lg border border-border bg-muted/30 p-4" aria-live="polite">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="inline-flex min-w-0 items-center gap-2 font-semibold">
          <Loader2 size={14} className="shrink-0 animate-spin" />
          <span className="truncate">{fileName}</span>
        </span>
        <span className="shrink-0 font-bold tabular-nums">{value}%</span>
      </div>
      <div
        role="progressbar"
        aria-label={`Reading ${fileName}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
        className="mt-3 h-2.5 overflow-hidden rounded-full bg-border"
      >
        <div
          className="h-full rounded-full bg-primary transition-[width] duration-500 ease-out"
          style={{ width: `${value}%` }}
        />
      </div>
      <p className="mt-2 text-xs text-muted-foreground">{message}</p>
    </div>
  );
}
