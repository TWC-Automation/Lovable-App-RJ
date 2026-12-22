import { MousePointer2 } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Shared pieces for the Help page demos. Every animation runs on the same
 * 8-second loop; position and timing are set with utility classes so the
 * demos stay declarative and never need inline styles.
 */

/** Moving pointer. Waypoints come from --cx1/--cy1 … --cx3/--cy3 classes. */
export function DemoCursor({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("demo-cursor pointer-events-none absolute z-30 text-foreground", className)}
    >
      <MousePointer2 size={18} className="drop-shadow" />
    </span>
  );
}

/** Expanding ring that marks the moment of a click. */
export function DemoClick({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "demo-pulse pointer-events-none absolute z-20 h-6 w-6 rounded-full border-2 border-primary",
        className,
      )}
    />
  );
}

/** A mock button. */
export function DemoButton({
  children,
  tone = "muted",
  className,
}: {
  children: React.ReactNode;
  tone?: "muted" | "primary" | "outline";
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-bold",
        tone === "primary" && "bg-primary text-badge-foreground",
        tone === "muted" && "bg-muted text-foreground",
        tone === "outline" && "border border-border bg-background text-foreground",
        className,
      )}
    >
      {children}
    </span>
  );
}

/** A mock input / text box. */
export function DemoBox({
  children,
  locked = false,
  className,
}: {
  children?: React.ReactNode;
  locked?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "block rounded-md border px-2 py-1.5 text-[11px]",
        locked
          ? "border-transparent bg-muted/60 text-muted-foreground"
          : "border-input bg-background text-foreground",
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Small all-caps label above a mock box. */
export function DemoLabel({ children }: { children: React.ReactNode }) {
  return (
    <span className="mb-1 block text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
      {children}
    </span>
  );
}

/** Card frame that stands in for a section of the real editor. */
export function DemoCard({
  title,
  children,
  className,
}: {
  title?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("rounded-lg border border-border bg-card p-3", className)}>
      {title && (
        <p className="mb-2 text-[10px] font-black uppercase tracking-widest text-accent">{title}</p>
      )}
      {children}
    </div>
  );
}
