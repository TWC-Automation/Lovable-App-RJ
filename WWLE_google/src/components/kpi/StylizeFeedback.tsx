import { useState } from "react";
import { Loader2, MessageSquare, Send } from "lucide-react";
import { FEEDBACK_MAX_LENGTH } from "@/lib/kpi-stylize-prompt";

export interface FeedbackTurn {
  id: string;
  instruction: string;
  /** Data URL of the version produced by that instruction. */
  preview: string;
}

interface Props {
  /** Session-only log of previous refinement rounds. */
  turns: FeedbackTurn[];
  busy: boolean;
  onSubmit: (instruction: string) => Promise<void>;
}

/**
 * Chat-style feedback box for iteratively refining the AI-stylized KPI chart.
 * History is session-only — nothing is persisted.
 */
export function StylizeFeedback({ turns, busy, onSubmit }: Props) {
  const [instruction, setInstruction] = useState("");

  const send = async () => {
    const text = instruction.trim();
    if (!text || busy) return;
    await onSubmit(text);
    // Only clear once the round succeeded, so a failed request can be retried.
    setInstruction("");
  };

  return (
    <div className="rounded-md border border-border bg-muted/30 p-3">
      <div className="mb-2 flex items-center gap-1.5 text-xs text-muted-foreground">
        <MessageSquare size={12} /> Want to make changes to the stylized version?
      </div>

      {turns.length > 0 && (
        <ul className="mb-3 space-y-2">
          {turns.map((turn) => (
            <li
              key={turn.id}
              className="flex items-center gap-3 rounded border border-border bg-background px-2 py-1.5"
            >
              <img
                src={turn.preview}
                alt=""
                className="h-10 w-16 shrink-0 rounded border border-border bg-white object-contain"
              />
              <span className="text-xs text-foreground">{turn.instruction}</span>
            </li>
          ))}
        </ul>
      )}

      <div className="flex items-end gap-2">
        <textarea
          value={instruction}
          onChange={(e) => setInstruction(e.target.value.slice(0, FEEDBACK_MAX_LENGTH))}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void send();
            }
          }}
          disabled={busy}
          rows={2}
          spellCheck
          lang="en"
          placeholder='e.g. "remove one line" or "make the axis labels bigger"'
          className="min-h-[2.5rem] flex-1 resize-y rounded-md border border-input bg-background px-2 py-1.5 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-50"
        />
        <button
          type="button"
          onClick={() => void send()}
          disabled={busy || instruction.trim().length === 0}
          className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-50"
        >
          {busy ? <Loader2 className="animate-spin" size={14} /> : <Send size={14} />} Send
        </button>
      </div>
    </div>
  );
}
