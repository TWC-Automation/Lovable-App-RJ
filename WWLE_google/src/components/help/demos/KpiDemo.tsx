import { Crop, Image as ImageIcon, Sparkles, Upload } from "lucide-react";
import { DemoButton, DemoCard, DemoClick, DemoCursor } from "./primitives";

/** Drop a picture in, trim the edges, accept a title, ask AI to tidy it. */
export function KpiDemo() {
  return (
    <div className="relative h-full">
      <DemoCard title="KPI Chart Image">
        <div className="flex gap-3">
          <div className="relative flex h-24 w-40 items-center justify-center rounded-md border-2 border-dashed border-primary/60 bg-background text-[10px] text-muted-foreground">
            <span className="demo-hide inline-flex items-center gap-1">
              <Upload size={12} /> Drag a picture here
            </span>
            <span className="demo-show absolute inset-1 flex items-end justify-center gap-1 rounded bg-muted/60 p-1">
              {[30, 55, 40, 70, 85].map((h) => (
                <span
                  key={h}
                  className={`w-3 rounded-sm bg-primary ${h > 60 ? "h-12" : h > 40 ? "h-8" : "h-5"}`}
                />
              ))}
            </span>
            <span className="demo-drop absolute -left-6 -top-4 inline-flex items-center gap-1 rounded border border-border bg-card px-1.5 py-1 text-[9px] shadow-elevated">
              <ImageIcon size={10} /> chart.png
            </span>
          </div>
          <div className="space-y-1.5">
            <DemoButton tone="outline">
              <Crop size={10} /> Trim edges
            </DemoButton>
            <DemoButton tone="outline">
              <Sparkles size={10} /> Tidy up with AI
            </DemoButton>
            <span className="demo-toolbar block rounded-md border border-border bg-card px-2 py-1 text-[9px] shadow-elevated">
              Suggested title: “Recordable injury rate”
              <span className="ml-1 font-bold text-accent">Use it</span>
            </span>
          </div>
        </div>
        <p className="mt-2 text-[10px] text-muted-foreground">
          Not happy with the AI version? Type what to change, like “remove one line”.
        </p>
      </DemoCard>

      <DemoCursor className="[--cx1:8%] [--cy1:20%] [--cx2:26%] [--cy2:36%] [--cx3:70%] [--cy3:40%]" />
      <DemoClick className="left-[22%] top-[30%] [animation-delay:2.4s]" />
    </div>
  );
}
