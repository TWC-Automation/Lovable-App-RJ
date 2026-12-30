import { Plus, Trash2 } from "lucide-react";
import { StatusIcon } from "@/components/status/StatusIcon";
import { DemoButton, DemoCard, DemoClick, DemoCursor } from "./primitives";

/** Add row sits under the last row and adds an empty row there; rows renumber themselves. */
export function MethodsDemo() {
  return (
    <div className="relative h-full">
      <DemoCard title="Methods">
        <div className="space-y-1 text-[11px]">
          {["Monthly plant safety walks", "Refresh the training deck"].map((text, i) => (
            <div key={text} className="flex items-center gap-2 border-b border-border pb-1">
              <span className="w-3 tabular-nums text-muted-foreground">{i + 1}</span>
              <span className="flex-1">{text}</span>
              <span className="w-16 text-muted-foreground">J. Diaz</span>
              <StatusIcon status={i === 1 ? "at_risk" : "on_track"} size={13} />
              <Trash2 size={11} className="text-muted-foreground" />
            </div>
          ))}
          <div className="demo-row flex items-center gap-2 border-b border-border pb-1">
            <span className="w-3 tabular-nums text-muted-foreground">3</span>
            <span className="flex-1 rounded border border-input bg-background px-1.5 py-1 text-muted-foreground">
              What is being done…
            </span>
            <span className="w-16 text-muted-foreground">Owner</span>
            <StatusIcon status="on_track" size={13} />
            <Trash2 size={11} className="text-muted-foreground" />
          </div>
        </div>
        <div className="mt-2 flex justify-start">
          <DemoButton tone="outline">
            <Plus size={10} /> Add row
          </DemoButton>
        </div>
        <p className="mt-2 text-[10px] text-muted-foreground">
          Fill in description, owner, timing and status. The bin icon removes a row.
        </p>
      </DemoCard>

      <DemoCursor className="[--cx1:80%] [--cy1:20%] [--cx2:14%] [--cy2:78%] [--cx3:40%] [--cy3:56%]" />
      <DemoClick className="left-[10%] top-[74%] [animation-delay:2s]" />
    </div>
  );
}
