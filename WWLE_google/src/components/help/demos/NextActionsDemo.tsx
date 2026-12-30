import { CalendarDays, Plus } from "lucide-react";
import { StatusIcon } from "@/components/status/StatusIcon";
import { DemoButton, DemoCard, DemoClick, DemoCursor } from "./primitives";

/** Next Actions rows need a description, an owner, a date and a status. */
export function NextActionsDemo() {
  return (
    <div className="relative h-full">
      <DemoCard title="Next Actions">
        <div className="grid grid-cols-[12px_1fr_60px_78px_16px] items-center gap-2 text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
          <span>#</span>
          <span>Description</span>
          <span>Owner</span>
          <span>Timing</span>
          <span>Status</span>
        </div>
        <div className="demo-row mt-1 grid grid-cols-[12px_1fr_60px_78px_16px] items-center gap-2 border-t border-border pt-1 text-[11px]">
          <span className="tabular-nums text-muted-foreground">1</span>
          <span className="rounded border border-input bg-background px-1.5 py-1">
            <span className="demo-typing">Book the Q4 review with plant leads</span>
          </span>
          <span>M. Ruiz</span>
          <span className="inline-flex items-center gap-1">
            <CalendarDays size={10} /> Oct 15
          </span>
          <StatusIcon status="on_track" size={13} />
        </div>
        <div className="mt-2 flex justify-start">
          <DemoButton tone="outline">
            <Plus size={10} /> Add row
          </DemoButton>
        </div>
        <p className="mt-3 text-[10px] text-muted-foreground">
          Same four things every time: what, who, when, how it is going.
        </p>
      </DemoCard>

      <DemoCursor className="[--cx1:80%] [--cy1:20%] [--cx2:14%] [--cy2:66%] [--cx3:38%] [--cy3:50%]" />
      <DemoClick className="left-[10%] top-[62%] [animation-delay:1.8s]" />
    </div>
  );
}
