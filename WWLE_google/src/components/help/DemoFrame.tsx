import { useState } from "react";
import { Pause, Play } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  /** Plain-English caption describing what the animation shows. */
  caption: string;
  children: React.ReactNode;
  className?: string;
}

/**
 * A small stage for a looping, code-drawn demo. Everything inside animates on
 * a shared 8-second loop; the button freezes it for readers who need more time.
 */
export function DemoFrame({ caption, children, className }: Props) {
  const [playing, setPlaying] = useState(true);

  return (
    <figure className="mt-4 overflow-hidden rounded-xl border border-border bg-card shadow-card">
      <div className="flex items-center justify-between border-b border-border bg-muted/50 px-3 py-2">
        <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          Watch it happen
        </span>
        <button
          type="button"
          onClick={() => setPlaying((p) => !p)}
          aria-label={playing ? "Pause the animation" : "Play the animation"}
          className="flex items-center gap-1.5 rounded-md border border-border bg-background px-2 py-1 text-xs font-semibold text-foreground hover:bg-muted"
        >
          {playing ? <Pause size={12} /> : <Play size={12} />}
          {playing ? "Pause" : "Play"}
        </button>
      </div>
      <div
        className={cn(
          "demo-stage relative h-56 w-full overflow-hidden bg-background p-4",
          !playing && "demo-paused",
          className,
        )}
      >
        {children}
      </div>
      <figcaption className="border-t border-border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
        {caption}
      </figcaption>
    </figure>
  );
}
