import { Bold, Italic, Underline } from "lucide-react";
import { DemoCard, DemoClick, DemoCursor } from "./primitives";

/** Selecting words brings up the little toolbar with bold, italic, underline. */
export function FormattingDemo() {
  return (
    <div className="relative h-full">
      <DemoCard title="Goal Statement">
        <div className="relative rounded-md border border-input bg-background p-2 text-[12px] leading-relaxed">
          Reduce recordable injuries by{" "}
          <span className="demo-select rounded bg-primary/30 px-0.5">20% by year end</span> across
          all plants.
          <span className="demo-toolbar absolute -top-7 left-24 flex gap-0.5 rounded-md border border-border bg-card px-1 py-0.5 shadow-elevated">
            <span className="rounded bg-muted p-1">
              <Bold size={11} />
            </span>
            <span className="rounded p-1">
              <Italic size={11} />
            </span>
            <span className="rounded p-1">
              <Underline size={11} />
            </span>
          </span>
        </div>
        <p className="mt-3 text-[11px] text-muted-foreground">
          After clicking <span className="font-bold">B</span>, the words look like this:{" "}
          <span className="demo-show font-bold">20% by year end</span>
        </p>
      </DemoCard>

      <DemoCursor className="[--cx1:14%] [--cy1:70%] [--cx2:46%] [--cy2:22%] [--cx3:30%] [--cy3:6%]" />
      <DemoClick className="left-[26%] top-1 [animation-delay:5s]" />
    </div>
  );
}
