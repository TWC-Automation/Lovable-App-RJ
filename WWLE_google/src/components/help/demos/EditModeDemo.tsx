import { Pencil } from "lucide-react";
import { DemoBox, DemoButton, DemoCard, DemoClick, DemoCursor, DemoLabel } from "./primitives";

/** Pressing Edit unlocks the page; the buttons swap to Cancel and Save. */
export function EditModeDemo() {
  return (
    <div className="relative h-full">
      <div className="flex items-start justify-end gap-2">
        <span className="demo-hide absolute right-0 top-0">
          <DemoButton tone="muted">
            <Pencil size={11} /> Edit
          </DemoButton>
        </span>
        <span className="demo-show absolute right-0 top-0 flex gap-1">
          <DemoButton tone="outline">Cancel</DemoButton>
          <DemoButton tone="primary">Save</DemoButton>
        </span>
      </div>

      <DemoCard title="Background" className="mt-10">
        <DemoLabel>Locked until you press Edit</DemoLabel>
        <span className="relative block">
          <span className="demo-hide block">
            <DemoBox locked>Grey boxes mean the page is read-only.</DemoBox>
          </span>
          <span className="demo-show absolute inset-0 block">
            <DemoBox>You can type in here now.</DemoBox>
          </span>
        </span>
      </DemoCard>

      <DemoCursor className="[--cx1:20%] [--cy1:75%] [--cx2:82%] [--cy2:6%] [--cx3:60%] [--cy3:60%]" />
      <DemoClick className="right-2 top-1 [animation-delay:2s]" />
    </div>
  );
}
