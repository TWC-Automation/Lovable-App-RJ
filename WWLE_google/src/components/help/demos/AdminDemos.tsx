import { History, Lock, Undo2, UserPlus, Wand2 } from "lucide-react";
import { DemoBox, DemoButton, DemoCard, DemoClick, DemoCursor, DemoLabel } from "./primitives";

/** Adding a person who can update initiatives. */
export function AdminUsersDemo() {
  return (
    <div className="relative h-full">
      <DemoCard title="Site Admin · People">
        <DemoLabel>Work email</DemoLabel>
        <DemoBox>
          <span className="demo-typing">jane.doe@wonderful.com</span>
        </DemoBox>
        <div className="mt-2">
          <DemoButton tone="primary">
            <UserPlus size={10} /> Add person
          </DemoButton>
        </div>
        <p className="mt-3 text-[10px] text-muted-foreground">
          Only wonderful.com addresses are accepted.
        </p>
      </DemoCard>
      <DemoCursor className="[--cx1:14%] [--cy1:80%] [--cx2:26%] [--cy2:36%] [--cx3:26%] [--cy3:56%]" />
      <DemoClick className="left-[22%] top-[50%] [animation-delay:4.4s]" />
    </div>
  );
}

/** Closing the quarter and opening the next one. */
export function AdminLockDemo() {
  return (
    <div className="relative h-full">
      <DemoCard title="Quarter">
        <span className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-[11px] font-bold">
          <History size={11} /> <span className="demo-hide">Q3 2026</span>
          <span className="demo-show">Q4 2026</span>
        </span>
        <div className="mt-3">
          <DemoButton tone="primary">
            <Lock size={10} /> Lock &amp; advance
          </DemoButton>
        </div>
        <p className="mt-3 max-w-xs text-[10px] text-muted-foreground">
          A full copy of every initiative is kept, then the new quarter opens for updates.
        </p>
      </DemoCard>
      <DemoCursor className="[--cx1:12%] [--cy1:82%] [--cx2:24%] [--cy2:46%] [--cx3:24%] [--cy3:46%]" />
      <DemoClick className="left-[20%] top-[40%] [animation-delay:2.4s]" />
    </div>
  );
}

/** Putting a quarter back exactly as it was. */
export function AdminRevertDemo() {
  return (
    <div className="relative h-full">
      <DemoCard title="Archived quarters">
        <div className="space-y-1 text-[11px]">
          {["Q3 2026", "Q2 2026"].map((q, i) => (
            <div
              key={q}
              className={`flex items-center justify-between rounded border border-border px-2 py-1 ${
                i === 0 ? "demo-pick" : ""
              }`}
            >
              <span>{q}</span>
              <span className="inline-flex items-center gap-1 text-muted-foreground">
                <Undo2 size={10} /> Go back to this
              </span>
            </div>
          ))}
        </div>
        <p className="mt-3 max-w-xs text-[10px] text-muted-foreground">
          Everything returns to exactly how it looked when that quarter was closed.
        </p>
      </DemoCard>
      <DemoCursor className="[--cx1:16%] [--cy1:80%] [--cx2:74%] [--cy2:26%] [--cx3:74%] [--cy3:26%]" />
      <DemoClick className="left-[70%] top-[20%] [animation-delay:2.4s]" />
    </div>
  );
}

/** Turning photographed worksheets into next year's initiatives. */
export function AdminBuilderDemo() {
  return (
    <div className="relative h-full">
      <DemoCard title="Builder">
        <div className="flex gap-3">
          <span className="flex h-20 w-24 items-center justify-center rounded-md border-2 border-dashed border-primary/60 text-center text-[9px] text-muted-foreground">
            Photo of a
            <br />
            handwritten page
          </span>
          <div className="flex-1 space-y-1.5">
            <DemoBox className="demo-show">Title: Reduce water use per acre</DemoBox>
            <DemoBox className="demo-row border-status-at-risk/60">
              Owner: <span className="bg-primary/25 px-0.5">J. Sm?th</span> — check this one
            </DemoBox>
            <DemoButton tone="primary">
              <Wand2 size={10} /> Publish
            </DemoButton>
          </div>
        </div>
        <p className="mt-2 text-[10px] text-muted-foreground">
          Anything the AI could not read clearly is highlighted next to the photo so you can correct
          it before publishing.
        </p>
      </DemoCard>
      <DemoCursor className="[--cx1:10%] [--cy1:24%] [--cx2:56%] [--cy2:40%] [--cx3:56%] [--cy3:58%]" />
      <DemoClick className="left-[52%] top-[52%] [animation-delay:5.4s]" />
    </div>
  );
}
