import { ALL_STATUSES, STATUS_META, StatusIcon } from "@/components/status/StatusIcon";
import { DemoCard, DemoClick, DemoCursor } from "./primitives";

/** Clicking one of the four symbols sets the status — no pasting icons. */
export function StatusDemo() {
  return (
    <div className="relative h-full">
      <DemoCard title="Overall Status">
        <div className="flex items-center gap-1 rounded-md border border-border bg-background p-1">
          {ALL_STATUSES.map((s, i) => (
            <span
              key={s}
              className={`flex items-center gap-1.5 rounded px-2 py-1 text-[11px] font-semibold ${
                i === 2 ? "demo-pick text-foreground" : "text-muted-foreground"
              }`}
            >
              <StatusIcon status={s} size={16} />
              {STATUS_META[s].label}
            </span>
          ))}
        </div>
        <ul className="mt-3 space-y-1 text-[11px] text-muted-foreground">
          <li>Circle — on track</li>
          <li>Circle with a line — complete</li>
          <li>Triangle — at risk, help needed</li>
          <li>Cross — stopped, urgent</li>
        </ul>
      </DemoCard>

      <DemoCursor className="[--cx1:10%] [--cy1:70%] [--cx2:56%] [--cy2:22%] [--cx3:56%] [--cy3:22%]" />
      <DemoClick className="left-[52%] top-[16%] [animation-delay:2.2s]" />
    </div>
  );
}
