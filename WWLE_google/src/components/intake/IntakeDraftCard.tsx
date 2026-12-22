import { Plus, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { ALL_STATUSES, STATUS_META, StatusIcon, type Status } from "@/components/status/StatusIcon";
import { CATEGORIES } from "@/lib/initiatives/model";
import { PUBLISH_STATE_LABEL, type DraftPublishState } from "@/lib/initiative-drafts";
import {
  emptyField,
  readyToPublish,
  unresolvedCount,
  type DraftField,
  type DraftFieldKey,
  type DraftRow,
  type IntakeDraft,
} from "@/lib/initiativeIntake";

import { UncertainField } from "./UncertainField";

interface Props {
  draft: IntakeDraft;
  selected: boolean;
  /** Whether this draft is already live on the home page. */
  publishState?: DraftPublishState;
  onSelect: () => void;
  onChange: (next: IntakeDraft) => void;
  onRemove: () => void;
  onInspect: (draft: IntakeDraft, flag: string) => void;
}

const STATE_STYLE: Record<DraftPublishState, string> = {
  unpublished: "border-border text-muted-foreground",
  published: "border-primary bg-primary/10 text-primary",
  edited: "border-amber-500 bg-amber-500/10 text-amber-700 dark:text-amber-300",
};

const newRow = (): DraftRow => ({
  id: `row-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
  description: emptyField(),
  owner: emptyField(),
  timing: emptyField(),
  status: "on_track",
  controlItem: emptyField(),
  supportingMembers: emptyField(),
  signOffs: emptyField(),
});

export function IntakeDraftCard({
  draft,
  selected,
  publishState = "unpublished",
  onSelect,
  onChange,
  onRemove,
  onInspect,
}: Props) {
  const pending = unresolvedCount(draft);
  const ready = readyToPublish(draft);

  const setField = (key: DraftFieldKey, value: DraftField) => onChange({ ...draft, [key]: value });

  const setRows = (key: "methods" | "nextActions", rows: DraftRow[]) =>
    onChange({ ...draft, [key]: rows });

  const rowSection = (key: "methods" | "nextActions", heading: string) => {
    const rows = draft[key];
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-bold">{heading}</h4>
          <button
            type="button"
            onClick={() => setRows(key, [...rows, newRow()])}
            className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs font-semibold hover:bg-muted"
          >
            <Plus size={12} /> Add row
          </button>
        </div>
        {rows.length === 0 && <p className="text-xs text-muted-foreground">No rows read.</p>}
        {rows.map((row, index) => (
          <div key={row.id} className="rounded-lg border border-border p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-bold text-muted-foreground">#{index + 1}</span>
              <button
                type="button"
                aria-label="Remove row"
                onClick={() =>
                  setRows(
                    key,
                    rows.filter((r) => r.id !== row.id),
                  )
                }
                className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <Trash2 size={13} />
              </button>
            </div>
            <div className="space-y-3">
              <UncertainField
                label="Description"
                field={row.description}
                multiline
                onChange={(v) =>
                  setRows(
                    key,
                    rows.map((r) => (r.id === row.id ? { ...r, description: v } : r)),
                  )
                }
                onInspect={(flag) => onInspect(draft, flag)}
              />
              <div className="grid gap-3 md:grid-cols-3">
                <UncertainField
                  label="Owner"
                  field={row.owner}
                  onChange={(v) =>
                    setRows(
                      key,
                      rows.map((r) => (r.id === row.id ? { ...r, owner: v } : r)),
                    )
                  }
                  onInspect={(flag) => onInspect(draft, flag)}
                />
                <UncertainField
                  label="Timing"
                  field={row.timing}
                  onChange={(v) =>
                    setRows(
                      key,
                      rows.map((r) => (r.id === row.id ? { ...r, timing: v } : r)),
                    )
                  }
                  onInspect={(flag) => onInspect(draft, flag)}
                />
                <div className="space-y-1.5">
                  <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                    Status
                  </span>
                  <div className="flex items-center gap-1">
                    {ALL_STATUSES.map((s: Status) => (
                      <button
                        key={s}
                        type="button"
                        title={STATUS_META[s].label}
                        onClick={() =>
                          setRows(
                            key,
                            rows.map((r) => (r.id === row.id ? { ...r, status: s } : r)),
                          )
                        }
                        className={cn(
                          "rounded-md border p-1.5",
                          row.status === s
                            ? "border-foreground bg-muted"
                            : "border-transparent hover:bg-muted",
                        )}
                      >
                        <StatusIcon status={s} size={16} />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              {key === "methods" && (
                <div className="grid gap-3 md:grid-cols-2">
                  {(
                    [
                      ["controlItem", "Control item"],
                      ["supportingMembers", "Supporting team members"],
                    ] as const
                  ).map(([field, label]) => (
                    <UncertainField
                      key={field}
                      label={label}
                      field={row[field]}
                      onChange={(v) =>
                        setRows(
                          key,
                          rows.map((r) => (r.id === row.id ? { ...r, [field]: v } : r)),
                        )
                      }
                      onInspect={(flag) => onInspect(draft, flag)}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <section
      onClick={onSelect}
      className={cn(
        "rounded-xl border bg-card p-5 shadow-sm transition",
        selected ? "border-primary ring-2 ring-primary/20" : "border-border",
      )}
    >
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <p className="kicker">Draft</p>
            <span
              className={cn(
                "rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide",
                STATE_STYLE[publishState],
              )}
            >
              {PUBLISH_STATE_LABEL[publishState]}
            </span>
          </div>
          <h3 className="text-lg font-black tracking-tight">
            {draft.title.text || "Untitled initiative"}
          </h3>
          <p
            className={cn(
              "mt-1 text-xs font-bold",
              ready ? "text-primary" : "text-amber-700 dark:text-amber-300",
            )}
          >
            {pending > 0
              ? `${pending} item${pending === 1 ? "" : "s"} need your review`
              : ready
                ? "Ready to publish"
                : "Add a title and pillar to publish"}
          </p>
        </div>
        <button
          type="button"
          onClick={onRemove}
          className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs font-semibold text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <Trash2 size={12} /> Discard
        </button>
      </div>

      <div className="space-y-4">
        <UncertainField
          label="Initiative title"
          field={draft.title}
          onChange={(v) => setField("title", v)}
          onInspect={(flag) => onInspect(draft, flag)}
        />
        <p className="text-xs font-semibold text-muted-foreground">
          {CATEGORIES.find((c) => c.id === draft.category)?.name ?? "No pillar chosen"}
          {draft.subgroup ? ` · ${draft.subgroup}` : ""}
        </p>
          <UncertainField
            label="Leader"
            field={draft.leader}
            onChange={(v) => setField("leader", v)}
            onInspect={(flag) => onInspect(draft, flag)}
          />
        <UncertainField
          label="Background"
          field={draft.background}
          multiline
          onChange={(v) => setField("background", v)}
          onInspect={(flag) => onInspect(draft, flag)}
        />

        {rowSection("methods", "Methods")}
        {rowSection("nextActions", "Next Actions")}
      </div>
    </section>
  );
}
