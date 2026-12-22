import { CalendarDays } from "lucide-react";
import { DemoCard, DemoClick, DemoCursor, DemoLabel } from "./primitives";

/** Pick a date from the calendar, then flip Delayed to turn the date red. */
export function TimingDemo() {
  return (
    <div className="relative h-full">
      <DemoCard title="Timing">
        <div className="flex items-start gap-6">
          <div>
            <DemoLabel>Date</DemoLabel>
            <span className="inline-flex items-center gap-1.5 rounded-md border border-input bg-background px-2 py-1 text-[11px]">
              <CalendarDays size={11} />
              <span className="demo-hide">Pick a date</span>
              <span className="demo-show demo-red font-bold">Sep 30, 2026</span>
            </span>
            <span className="demo-calendar mt-2 grid w-32 grid-cols-7 gap-0.5 rounded-md border border-border bg-card p-1.5 text-[8px]">
              {Array.from({ length: 28 }, (_, i) => (
                <span
                  key={i}
                  className={`flex h-3 items-center justify-center rounded ${
                    i === 22 ? "bg-primary font-bold text-badge-foreground" : "text-foreground"
                  }`}
                >
                  {i + 1}
                </span>
              ))}
            </span>
          </div>
          <div>
            <DemoLabel>Delayed</DemoLabel>
            <span className="demo-switch inline-flex h-5 w-9 items-center rounded-full border border-border p-0.5">
              <span className="demo-knob h-3.5 w-3.5 rounded-full bg-background shadow" />
            </span>
            <p className="mt-2 w-32 text-[10px] text-muted-foreground">
              Switch on and the date turns red on the slide.
            </p>
          </div>
        </div>
      </DemoCard>

      <DemoCursor className="[--cx1:12%] [--cy1:80%] [--cx2:22%] [--cy2:56%] [--cx3:68%] [--cy3:26%]" />
      <DemoClick className="left-[16%] top-[48%] [animation-delay:2s]" />
      <DemoClick className="left-[64%] top-[20%] [animation-delay:5.6s]" />
    </div>
  );
}
