import { IndentDecrease, IndentIncrease, Plus } from "lucide-react";
import { DemoButton, DemoCard, DemoClick, DemoCursor } from "./primitives";

/** Add a bullet, then indent it so it sits under the one above. */
export function ResultsDemo() {
  return (
    <div className="relative h-full">
      <DemoCard title="Current Results">
        <ul className="space-y-1.5 text-[11px]">
          <li className="flex items-start gap-2">
            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
            <span>Injury rate down 12% versus last quarter</span>
          </li>
          <li className="demo-indent flex items-start gap-2">
            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full border-2 border-primary" />
            <span className="flex-1">Biggest drop at the Lost Hills plant</span>
            <span className="flex gap-1 text-muted-foreground">
              <IndentIncrease size={11} />
              <IndentDecrease size={11} />
            </span>
          </li>
        </ul>
        <div className="mt-2 flex justify-start">
          <DemoButton tone="outline">
            <Plus size={10} /> Add row
          </DemoButton>
        </div>
        <p className="mt-3 text-[10px] text-muted-foreground">
          The arrow buttons (or the Tab key) move a bullet in and out.
        </p>
      </DemoCard>

      <DemoCursor className="[--cx1:80%] [--cy1:20%] [--cx2:14%] [--cy2:66%] [--cx3:80%] [--cy3:40%]" />
      <DemoClick className="left-[10%] top-[62%] [animation-delay:1.8s]" />
      <DemoClick className="right-[16%] top-[44%] [animation-delay:4.6s]" />
    </div>
  );
}
