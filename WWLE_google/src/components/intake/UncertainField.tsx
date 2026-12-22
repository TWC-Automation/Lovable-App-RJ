import { AlertTriangle, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import type { DraftField } from "@/lib/initiativeIntake";
import { unresolvedFlags } from "@/lib/initiativeIntake";

interface Props {
  label: string;
  field: DraftField;
  multiline?: boolean;
  placeholder?: string;
  onChange: (next: DraftField) => void;
  /** Called when the reviewer wants to see the source image for a flag. */
  onInspect?: (flag: string) => void;
}

/**
 * One transcribed field with its AI uncertainty flags. A flag stays visible
 * until the wording is edited or the reviewer confirms it as correct.
 */
export function UncertainField({
  label,
  field,
  multiline,
  placeholder,
  onChange,
  onInspect,
}: Props) {
  const flags = unresolvedFlags(field);
  const hasFlags = flags.length > 0;

  const inputClass = cn(
    "w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30",
    hasFlags
      ? "border-amber-500 bg-amber-50 dark:bg-amber-950/30"
      : "border-input focus:border-primary",
  );

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-2">
        <label className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
          {label}
        </label>
        {hasFlags && (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900 dark:bg-amber-900/40 dark:text-amber-200">
            <AlertTriangle size={11} />
            {flags.length} to check
          </span>
        )}
      </div>
      {multiline ? (
        <textarea
          value={field.text}
          spellCheck
          rows={3}
          placeholder={placeholder}
          onChange={(e) => onChange({ ...field, text: e.target.value })}
          className={inputClass}
        />
      ) : (
        <input
          type="text"
          value={field.text}
          spellCheck
          placeholder={placeholder}
          onChange={(e) => onChange({ ...field, text: e.target.value })}
          className={inputClass}
        />
      )}
      {hasFlags && (
        <ul className="space-y-1">
          {flags.map((flag) => (
            <li key={flag} className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded bg-amber-200/70 px-1.5 py-0.5 font-mono text-amber-900 dark:bg-amber-900/50 dark:text-amber-100">
                {flag}
              </span>
              <span className="text-muted-foreground">not read confidently</span>
              {onInspect && (
                <button
                  type="button"
                  onClick={() => onInspect(flag)}
                  className="font-semibold text-primary underline-offset-2 hover:underline"
                >
                  View image
                </button>
              )}
              <button
                type="button"
                onClick={() => onChange({ ...field, confirmed: [...field.confirmed, flag] })}
                className="inline-flex items-center gap-1 rounded border border-border px-1.5 py-0.5 font-semibold hover:bg-muted"
              >
                <Check size={11} /> Correct as-is
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
