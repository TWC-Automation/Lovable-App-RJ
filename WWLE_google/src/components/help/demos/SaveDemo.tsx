import { Check, Save } from "lucide-react";
import { DemoButton, DemoCard, DemoClick, DemoCursor } from "./primitives";

/** Nothing is stored until Save is clicked; Cancel throws changes away. */
export function SaveDemo() {
  return (
    <div className="relative h-full">
      <div className="flex justify-end gap-1">
        <DemoButton tone="outline">Cancel</DemoButton>
        <DemoButton tone="primary">
          <Save size={10} /> Save
        </DemoButton>
      </div>

      <DemoCard className="mt-6">
        <p className="text-[11px] text-muted-foreground">
          Your typing lives only in the page until you press Save.
        </p>
        <span className="demo-show mt-3 inline-flex items-center gap-1.5 rounded-md border border-primary/40 bg-primary/10 px-2 py-1 text-[11px] font-bold text-foreground">
          <Check size={12} /> Initiative saved.
        </span>
        <p className="mt-3 text-[10px] text-muted-foreground">
          Save buttons sit at the top and the bottom of the page — use whichever is closer.
        </p>
      </DemoCard>

      <DemoCursor className="[--cx1:24%] [--cy1:78%] [--cx2:88%] [--cy2:4%] [--cx3:60%] [--cy3:52%]" />
      <DemoClick className="right-2 top-0 [animation-delay:2.2s]" />
    </div>
  );
}
