import { KpiImageDraftContext } from "@/lib/kpi-image-draft";
import { removeUnusedKpiFiles, type KpiImageRow } from "@/lib/kpiImages";
import { createFileRoute, Link, useBlocker } from "@tanstack/react-router";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import {
  NO_STATUS_LABEL,
  NoStatusIcon,
  StatusIcon,
  StatusPicker,
  type RowStatus,
  type Status,
} from "@/components/status/StatusIcon";
import {
  CATEGORIES,
  parseResultBullets,
  serializeResultBullets,
  type Initiative,
  type MethodRow,
  type NextAction,
} from "@/lib/initiatives/model";
import { useInitiative, useInitiativesQuery, useSaveInitiative } from "@/lib/initiatives/service";
import { toast } from "sonner";
import { ScaledSlide } from "@/components/slide/ScaledSlide";
import { InitiativeSlide } from "@/components/slide/InitiativeSlide";
import { KpiImageEditor } from "@/components/kpi/KpiImageEditor";
import { useAppState, formatQuarter } from "@/lib/appState";
import {
  ArrowLeft,
  IndentDecrease,
  IndentIncrease,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { RichTextField } from "@/components/editor/RichTextField";
import { TimingField } from "@/components/editor/TimingField";
import { SortableBody, SortableRow } from "@/components/editor/SortableRows";
import { arrayMove } from "@dnd-kit/sortable";
import { HelpHint } from "@/components/help/HelpHint";
import type { HelpTopicId } from "@/lib/help/topics";

const NONE_VALUE = "__none__";
const OTHER_VALUE = "__other__";

/** One editable Current Results bullet. The id keeps caret focus stable. */
interface ResultRow {
  id: string;
  text: string;
  /** 0 = bullet, 1 = sub-bullet of the row above. */
  level: 0 | 1;
}

let resultRowSeq = 0;
function nextRowId(): string {
  resultRowSeq += 1;
  return `r-${resultRowSeq}`;
}

function SubgroupPicker({
  category,
  value,
  onChange,
}: {
  category: string;
  value: string;
  onChange: (next: string) => void;
}) {
  const defined = CATEGORIES.find((c) => c.id === category)?.subgroupOrder ?? [];
  const options = value && !defined.includes(value) ? [...defined, value] : defined;
  const [isCustom, setIsCustom] = useState(false);

  const selectValue = isCustom ? OTHER_VALUE : value ? value : NONE_VALUE;

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <select
        value={selectValue}
        onChange={(e) => {
          const next = e.target.value;
          if (next === OTHER_VALUE) {
            setIsCustom(true);
            onChange("");
            return;
          }
          setIsCustom(false);
          onChange(next === NONE_VALUE ? "" : next);
        }}
        className="rounded-md border border-input bg-background px-2 py-1 text-xs font-bold uppercase tracking-wider text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
      >
        <option value={NONE_VALUE}>None</option>
        {options.map((sg) => (
          <option key={sg} value={sg}>
            {sg}
          </option>
        ))}
        <option value={OTHER_VALUE}>Other…</option>
      </select>
      {isCustom && (
        <input
          value={value}
          onChange={(e) => onChange(e.target.value.slice(0, 120))}
          placeholder="New subgroup name"
          spellCheck={true}
          lang="en"
          className="rounded-md border border-input bg-background px-2 py-1 text-xs font-semibold text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
        />
      )}
    </span>
  );
}

export const Route = createFileRoute("/_authenticated/initiative/$slug")({
  head: ({ params }) => ({
    meta: [
      { title: `Edit · ${params.slug}` },
      { name: "description", content: "Edit a Wonderful Way Level Enterprise (WW LE) initiative." },
    ],
  }),
  component: EditorPage,
});

function EditorPage() {
  const { slug } = Route.useParams();
  const initiative = useInitiative(slug);
  const { isPending, isError } = useInitiativesQuery();
  const saveInitiativeContent = useSaveInitiative();
  const { data: appState } = useAppState();
  const quarterLabel = formatQuarter(appState);
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState<Initiative | null>(null);
  const [resultDraft, setResultDraft] = useState<ResultRow[] | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [imageDrafts, setImageDrafts] = useState<Record<string, KpiImageRow | null>>({});
  const [imageBusy, setImageBusy] = useState(false);
  const uploadedImages = useRef(new Set<string>());
  const editSession = useRef(false);
  const cleanupImages = () => {
    const paths = [...uploadedImages.current];
    uploadedImages.current.clear();
    void removeUnusedKpiFiles(paths);
  };
  useEffect(
    () => () => {
      editSession.current = false;
      const paths = [...uploadedImages.current];
      uploadedImages.current.clear();
      void removeUnusedKpiFiles(paths);
    },
    [],
  );
  const trackImage = (path: string) => {
    if (editSession.current) uploadedImages.current.add(path);
    else void removeUnusedKpiFiles([path]);
  };
  const { isAdmin } = useCurrentUser();
  /** Bumped to remount the preview slide, which re-reads the stored KPI image. */
  const [previewKey, setPreviewKey] = useState(0);
  const [isRefreshingPreview, setIsRefreshingPreview] = useState(false);

  /**
   * Re-renders the preview with everything current, saved or not: commits the
   * focused editor field, then remounts the slide so the KPI chart is refetched.
   */
  const refreshPreview = () => {
    const active = document.activeElement;
    if (active instanceof HTMLElement) active.blur();
    setIsRefreshingPreview(true);
    setPreviewKey((k) => k + 1);
    window.setTimeout(() => setIsRefreshingPreview(false), 600);
  };

  const view = isEditing && draft ? draft : initiative;

  const isDirty =
    Object.keys(imageDrafts).length > 0 ||
    (!!draft && !!initiative && JSON.stringify(draft) !== JSON.stringify(initiative));
  useBlocker({
    shouldBlockFn: () =>
      isEditing &&
      (isDirty || imageBusy || isSaving) &&
      !window.confirm("Leave this page and discard unsaved initiative and image changes?"),
    enableBeforeUnload: isEditing && (isDirty || imageBusy || isSaving),
  });

  if (!initiative) {
    return (
      <div className="min-h-screen bg-background">
        <AppHeader />
        <div className="mx-auto max-w-3xl px-6 py-16 text-center">
          <p className="text-muted-foreground">
            {isPending
              ? "Loading initiative…"
              : isError
                ? "Could not load initiatives. Please try again."
                : "Initiative not found."}
          </p>
          <Link to="/" className="mt-4 inline-block text-sm font-semibold text-primary">
            ← Back to dashboard
          </Link>
        </div>
      </div>
    );
  }

  const cat = CATEGORIES.find((c) => c.id === initiative.category);

  const patchDraft = (patch: Partial<Initiative>) => setDraft((d) => (d ? { ...d, ...patch } : d));

  const updateMethod = (idx: number, patch: Partial<MethodRow>) =>
    setDraft((d) => {
      if (!d) return d;
      const methods = [...d.methods];
      methods[idx] = { ...methods[idx], ...patch };
      return { ...d, methods };
    });
  const addMethod = () =>
    setDraft((d) =>
      d
        ? {
            ...d,
            methods: [
              ...d.methods,
              { id: `m${Date.now()}`, status: "on_track", description: "", owner: "", timing: "" },
            ],
          }
        : d,
    );
  const moveMethod = (from: number, to: number) =>
    setDraft((d) => (d ? { ...d, methods: arrayMove(d.methods, from, to) } : d));
  const removeMethod = (idx: number) =>
    setDraft((d) => (d ? { ...d, methods: d.methods.filter((_, i) => i !== idx) } : d));

  /** Renames the first (and only) KPI shown on the slide. */
  const updateKpiName = (name: string) =>
    setDraft((d) => {
      if (!d || !d.kpis[0]) return d;
      const kpis = [...d.kpis];
      kpis[0] = { ...kpis[0], name };
      return { ...d, kpis };
    });

  const updateAction = (idx: number, patch: Partial<NextAction>) =>
    setDraft((d) => {
      if (!d) return d;
      const next = [...d.nextActions];
      next[idx] = { ...next[idx], ...patch };
      return { ...d, nextActions: next };
    });
  const addAction = () =>
    setDraft((d) =>
      d
        ? {
            ...d,
            nextActions: [
              ...d.nextActions,
              { id: `n${Date.now()}`, description: "", owner: "", due: "", status: "on_track" },
            ],
          }
        : d,
    );
  const moveAction = (from: number, to: number) =>
    setDraft((d) => (d ? { ...d, nextActions: arrayMove(d.nextActions, from, to) } : d));
  const removeAction = (idx: number) =>
    setDraft((d) => (d ? { ...d, nextActions: d.nextActions.filter((_, i) => i !== idx) } : d));

  /**
   * While editing, result rows live in their own state so a row can hold
   * trailing spaces or be temporarily empty. Trimming/dropping empty lines
   * happens only when saving.
   */
  const resultRows: ResultRow[] =
    isEditing && resultDraft
      ? resultDraft
      : parseResultBullets(view?.currentResults ?? "").map((b, idx) => ({
          id: `r${idx}`,
          text: b.text,
          level: b.level,
        }));
  const setResultRows = (rows: ResultRow[]) => {
    // First row can never be a sub-bullet.
    const normalized = rows.map((r, i) => (i === 0 ? { ...r, level: 0 as const } : r));
    setResultDraft(normalized);
    // Raw mirror: keeps trailing spaces while editing; markers keep the levels.
    patchDraft({
      currentResults: normalized
        .map((r, i) => (r.level === 1 && i > 0 ? `- ${r.text}` : r.text))
        .join("\n"),
    });
  };
  const updateResult = (idx: number, value: string) =>
    setResultRows(resultRows.map((r, i) => (i === idx ? { ...r, text: value } : r)));
  const addResult = () =>
    setResultRows([
      ...resultRows,
      { id: nextRowId(), text: "", level: resultRows[resultRows.length - 1]?.level ?? 0 },
    ]);
  const removeResult = (idx: number) =>
    setResultRows(
      resultRows
        .filter((_, i) => i !== idx)
        // A removed parent leaves its sub-bullets promoted rather than orphaned.
        .map((r, i) => (i === idx && r.level === 1 ? { ...r, level: 0 as const } : r)),
    );
  const setResultLevel = (idx: number, level: 0 | 1) =>
    setResultRows(resultRows.map((r, i) => (i === idx ? { ...r, level } : r)));

  const beginEdit = () => {
    editSession.current = true;
    setImageDrafts({});
    setDraft(structuredClone(initiative));
    setResultDraft(
      parseResultBullets(initiative.currentResults).map((b) => ({
        id: nextRowId(),
        text: b.text,
        level: b.level,
      })),
    );
    setIsEditing(true);
  };
  const cancelEdit = () => {
    if (imageBusy || isSaving) return;
    if (isDirty && !window.confirm("Discard unsaved changes?")) return;
    editSession.current = false;
    cleanupImages();
    setImageDrafts({});
    setDraft(null);
    setResultDraft(null);
    setIsEditing(false);
  };
  const saveEdit = async () => {
    if (imageBusy || isSaving) return;
    if (!draft) {
      setIsEditing(false);
      return;
    }
    setIsSaving(true);
    try {
      await saveInitiativeContent(
        {
          ...draft,
          currentResults: serializeResultBullets(parseResultBullets(draft.currentResults)),
        },
        Object.entries(imageDrafts).map(([key, row]) => ({
          kpiId: key.slice(slug.length + 1),
          row,
        })),
      );
      editSession.current = false;
      cleanupImages();
      setImageDrafts({});
      setDraft(null);
      setResultDraft(null);
      setIsEditing(false);
      toast.success("Initiative saved.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save this initiative.");
    } finally {
      setIsSaving(false);
    }
  };

  const EditToggle = () =>
    isEditing ? (
      <div className="flex items-center gap-2">
        <button
          onClick={cancelEdit}
          disabled={isSaving || imageBusy}
          className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-3 py-1.5 text-sm font-semibold text-foreground hover:bg-muted"
        >
          <X size={14} /> Cancel
        </button>
        <button
          onClick={() => void saveEdit()}
          disabled={isSaving || imageBusy}
          className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
        >
          <Save size={14} /> {isSaving ? "Saving…" : "Save"}
        </button>
      </div>
    ) : (
      <button
        onClick={beginEdit}
        className="inline-flex items-center gap-2 rounded-md border border-border bg-muted px-4 py-2 text-sm font-bold text-foreground shadow-sm transition hover:bg-muted/70 hover:shadow-md"
        title="Right-click underlined words for spelling suggestions"
      >
        <Pencil size={16} /> Edit
      </button>
    );

  const v = view!;

  return (
    <KpiImageDraftContext.Provider value={imageDrafts}>
      <div className="min-h-screen bg-background" lang="en">
        <AppHeader />

        <div className="mx-auto max-w-[1100px] px-4 py-6 sm:px-6 sm:py-10">
          <div className="flex items-center justify-between">
            <Link
              to="/"
              className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-4 py-2.5 text-base font-bold text-foreground shadow-sm transition hover:border-primary hover:bg-muted hover:text-primary"
            >
              <ArrowLeft size={18} /> Back to dashboard
            </Link>
            <div className="flex items-center gap-2">
              <HelpHint topic="edit-mode" label="How editing works" />
              <EditToggle />
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
            <div className="min-w-0 flex-1">
              <p className="kicker-lg">
                {cat?.name} ·{" "}
                {isEditing && isAdmin ? (
                  <SubgroupPicker
                    category={v.category}
                    value={v.subgroup}
                    onChange={(next) => patchDraft({ subgroup: next })}
                  />
                ) : (
                  v.subgroup
                )}{" "}
                · #{v.codeNumber}
              </p>
              {isEditing && isAdmin && (
                <p className="mt-1 text-xs text-muted-foreground">
                  Changing the subgroup changes this initiative&apos;s code and where it appears on
                  the dashboard and in the presentation.
                </p>
              )}
              <AutoTextarea
                value={v.title}
                onChange={(val) => patchDraft({ title: val })}
                disabled={!isEditing}
                className="mt-1 block w-full min-w-0 resize-none overflow-hidden bg-transparent text-2xl font-black leading-tight tracking-tight text-foreground outline-none focus:bg-muted focus:px-2 focus:py-1 focus:rounded-md disabled:cursor-default sm:text-3xl"
              />
              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                <div className="flex w-full min-w-0 items-center gap-2 sm:w-auto">
                  <span className="shrink-0 text-muted-foreground">Leader:</span>
                  <LeaderInput
                    value={v.leader}
                    onChange={(val) => patchDraft({ leader: val })}
                    disabled={!isEditing}
                  />
                </div>
                <span className="basis-full text-xs text-muted-foreground sm:ml-3 sm:basis-auto">
                  Last updated {initiative.updatedAt} by {initiative.updatedBy}
                </span>
              </div>
            </div>

            <div className="w-full shrink-0 overflow-x-auto rounded-lg border border-border bg-card p-4 sm:w-auto">
              <p className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Overall Status
              </p>
              <StatusPicker
                value={v.overallStatus}
                onChange={(s) => isEditing && patchDraft({ overallStatus: s })}
              />
            </div>
          </div>

          {/* Background */}
          <SectionCard title="Background" helpTopic="formatting">
            <RichTextField
              value={v.background}
              onChange={(val) => patchDraft({ background: val })}
              disabled={!isEditing}
              multiline
              placeholder="Why this initiative exists and the context behind it…"
              className="min-h-20 border-input bg-background p-3"
            />
          </SectionCard>

          {/* Goal Statement */}
          <SectionCard title="Goal Statement" helpTopic="formatting">
            <RichTextField
              value={v.goal}
              onChange={(val) => patchDraft({ goal: val })}
              disabled={!isEditing}
              multiline
              placeholder="The measurable outcome this initiative will deliver…"
              className="min-h-20 border-input bg-background p-3"
            />
          </SectionCard>

          {/* Methods */}
          <SectionCard
            title="Methods"
            helpTopic="methods"
            onAdd={isEditing ? addMethod : undefined}
            addLabel="Add method"
          >
            <div className="-mx-2 overflow-x-auto px-2">
              <table className="w-full min-w-[900px] table-fixed text-sm lg:min-w-0">
                <thead>
                  <tr className="border-b border-border text-left text-xs uppercase tracking-wider text-muted-foreground">
                    <th className={isEditing ? "w-14 py-2" : "w-8 py-2"}>#</th>
                    <th className="py-2">Description</th>
                    <th className="w-24 py-2">Control Item</th>
                    <th className="w-24 py-2">Owner</th>
                    <th className="w-28 py-2">Timing</th>
                    <th className="w-24 py-2">Supporting Team</th>
                    <th className="w-24 py-2">Sign Offs</th>

                    {isEditing && <th className="w-20 py-2 text-center">Delayed</th>}
                    <th className="w-20 py-2">Status</th>
                    <th className="w-10 py-2" />
                  </tr>
                </thead>
                <SortableBody ids={v.methods.map((m) => m.id)} onMove={moveMethod}>
                  {v.methods.map((m, idx) => (
                    <SortableRow
                      key={m.id}
                      id={m.id}
                      enabled={isEditing}
                      className="border-b border-border last:border-0"
                    >
                      {(handle) => (
                        <>
                          <td className="py-2 pr-2 align-top text-sm tabular-nums text-muted-foreground">
                            <div className="flex items-start gap-0.5">
                              {handle}
                              <span className={handle ? "pt-0.5" : undefined}>{idx + 1}</span>
                            </div>
                          </td>
                          <td className="min-w-0 py-2 pr-2 align-top">
                            <RichTextField
                              value={m.description}
                              onChange={(v) => updateMethod(idx, { description: v })}
                              placeholder="What is being done…"
                              className="break-words [overflow-wrap:anywhere]"
                              disabled={!isEditing}
                            />
                          </td>
                          <td className="py-2 pr-2 align-top">
                            <WrapCellInput
                              value={m.controlItem ?? ""}
                              onChange={(v) => updateMethod(idx, { controlItem: v })}
                              placeholder="Control item"
                              disabled={!isEditing}
                            />
                          </td>
                          <td className="py-2 pr-2 align-top">
                            <WrapCellInput
                              value={m.owner}
                              onChange={(v) => updateMethod(idx, { owner: v })}
                              placeholder="Owner"
                              disabled={!isEditing}
                            />
                          </td>
                          <td className="py-2 pr-2 align-top">
                            <TimingField
                              value={m.timing}
                              onChange={(v) => updateMethod(idx, { timing: v })}
                              disabled={!isEditing}
                              alert={m.timingAlert === true}
                            />
                          </td>
                          <td className="py-2 pr-2 align-top">
                            <WrapCellInput
                              value={m.supportingMembers ?? ""}
                              onChange={(v) => updateMethod(idx, { supportingMembers: v })}
                              placeholder="Supporting team"
                              disabled={!isEditing}
                            />
                          </td>
                          <td className="py-2 pr-2 align-top">
                            <WrapCellInput
                              value={m.signOffs ?? ""}
                              onChange={(v) => updateMethod(idx, { signOffs: v })}
                              placeholder="Sign offs"
                              disabled={!isEditing}
                            />
                          </td>

                          {isEditing && (
                            <td className="py-2 pr-2 text-center">
                              <TimingAlertToggle
                                active={m.timingAlert === true}
                                onToggle={() =>
                                  updateMethod(idx, { timingAlert: !(m.timingAlert === true) })
                                }
                              />
                            </td>
                          )}

                          <td className="py-2 pr-2 align-top">
                            <CompactStatus
                              value={m.status}
                              onChange={(s) => updateMethod(idx, { status: s })}
                              disabled={!isEditing}
                              grid
                            />
                          </td>
                          <td className="py-2 text-right">
                            {isEditing && (
                              <button
                                onClick={() => removeMethod(idx)}
                                className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-destructive"
                              >
                                <Trash2 size={14} />
                              </button>
                            )}
                          </td>
                        </>
                      )}
                    </SortableRow>
                  ))}
                </SortableBody>
              </table>
            </div>
          </SectionCard>

          {/* Next Actions */}
          <SectionCard
            title="Next Actions"
            helpTopic="next-actions"
            onAdd={isEditing ? addAction : undefined}
            addLabel="Add next action"
          >
            <div className="-mx-2 overflow-x-auto px-2">
              <table className="w-full min-w-[900px] table-fixed text-sm lg:min-w-0">
                <thead>
                  <tr className="border-b border-border text-left text-xs uppercase tracking-wider text-muted-foreground">
                    <th className={isEditing ? "w-14 py-2" : "w-8 py-2"}>#</th>
                    <th className="py-2">Description</th>
                    <th className="w-28 py-2">Owner</th>
                    <th className="w-32 py-2">Timing</th>
                    {isEditing && <th className="w-20 py-2 text-center">Delayed</th>}
                    <th className="w-40 py-2">Status</th>
                    <th className="w-10 py-2" />
                  </tr>
                </thead>
                <SortableBody ids={v.nextActions.map((n) => n.id)} onMove={moveAction}>
                  {v.nextActions.map((n, idx) => (
                    <SortableRow
                      key={n.id}
                      id={n.id}
                      enabled={isEditing}
                      className="border-b border-border last:border-0"
                    >
                      {(handle) => (
                        <>
                          <td className="py-2 pr-2 align-top text-sm tabular-nums text-muted-foreground">
                            <div className="flex items-start gap-0.5">
                              {handle}
                              <span className={handle ? "pt-0.5" : undefined}>{idx + 1}</span>
                            </div>
                          </td>
                          <td className="min-w-0 py-2 pr-2">
                            <RichTextField
                              value={n.description}
                              onChange={(v) => updateAction(idx, { description: v })}
                              placeholder="What's next…"
                              className="break-words [overflow-wrap:anywhere]"
                              disabled={!isEditing}
                            />
                          </td>
                          <td className="py-2 pr-2">
                            <CellInput
                              value={n.owner}
                              onChange={(v) => updateAction(idx, { owner: v })}
                              disabled={!isEditing}
                            />
                          </td>
                          <td className="py-2 pr-2">
                            <TimingField
                              value={n.due}
                              onChange={(v) => updateAction(idx, { due: v })}
                              disabled={!isEditing}
                              alert={n.timingAlert === true}
                            />
                          </td>
                          {isEditing && (
                            <td className="py-2 pr-2 text-center">
                              <TimingAlertToggle
                                active={n.timingAlert === true}
                                onToggle={() =>
                                  updateAction(idx, { timingAlert: !(n.timingAlert === true) })
                                }
                              />
                            </td>
                          )}

                          <td className="py-2 pr-2">
                            <CompactStatus
                              value={n.status ?? "on_track"}
                              onChange={(s) => updateAction(idx, { status: s })}
                              disabled={!isEditing}
                            />
                          </td>
                          <td className="py-2 text-right">
                            {isEditing && (
                              <button
                                onClick={() => removeAction(idx)}
                                className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-destructive"
                              >
                                <Trash2 size={14} />
                              </button>
                            )}
                          </td>
                        </>
                      )}
                    </SortableRow>
                  ))}
                </SortableBody>
              </table>
            </div>
          </SectionCard>

          {/* Current Results */}
          <SectionCard
            title="Current Results"
            helpTopic="current-results"
            onAdd={isEditing ? addResult : undefined}
          >
            <ul className="space-y-1">
              {resultRows.length === 0 && (
                <li className="text-sm text-muted-foreground">
                  No results yet{isEditing ? " — use “Add row” to add one." : "."}
                </li>
              )}
              {resultRows.map((row, idx) => (
                <li
                  key={row.id}
                  className={`flex items-start gap-2 ${row.level === 1 ? "pl-8" : ""}`}
                >
                  {row.level === 1 ? (
                    <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full border-2 border-primary" />
                  ) : (
                    <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                  )}
                  <div className="min-w-0 flex-1">
                    <RichTextField
                      value={row.text}
                      onChange={(val) => updateResult(idx, val)}
                      placeholder="A result achieved this quarter…"
                      disabled={!isEditing}
                      onTab={(shift) => {
                        if (shift) setResultLevel(idx, 0);
                        else if (idx > 0) setResultLevel(idx, 1);
                      }}
                    />
                  </div>
                  {isEditing && (
                    <span className="flex items-center gap-1">
                      <button
                        onClick={() => setResultLevel(idx, 1)}
                        disabled={idx === 0 || row.level === 1}
                        className="mt-1 rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent"
                        title="Make sub-bullet (Tab)"
                        aria-label="Make sub-bullet"
                      >
                        <IndentIncrease size={14} />
                      </button>
                      <button
                        onClick={() => setResultLevel(idx, 0)}
                        disabled={row.level === 0}
                        className="mt-1 rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent"
                        title="Make top-level bullet (Shift+Tab)"
                        aria-label="Make top-level bullet"
                      >
                        <IndentDecrease size={14} />
                      </button>
                      <button
                        onClick={() => removeResult(idx)}
                        className="mt-1 rounded p-1 text-muted-foreground hover:bg-muted hover:text-destructive"
                        aria-label="Delete result"
                      >
                        <Trash2 size={14} />
                      </button>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </SectionCard>

          {/* KPI Chart Image (per first KPI, matching presenter slide) */}
          {!v.kpis[0] && (
            <SectionCard title="KPI Chart Image" helpTopic="kpi-chart">
              {isEditing ? (
                <button
                  type="button"
                  onClick={() =>
                    patchDraft({
                      kpis: [
                        { id: crypto.randomUUID(), name: "", unit: "", mode: "image", series: [] },
                      ],
                    })
                  }
                  className="rounded-md border border-border px-3 py-2 text-sm font-semibold"
                >
                  <Plus size={14} className="mr-1 inline" /> Add KPI
                </button>
              ) : (
                <p className="text-sm text-muted-foreground">Select Edit to add a KPI chart.</p>
              )}
            </SectionCard>
          )}
          {v.kpis[0] && (
            <SectionCard
              title="KPI Chart Image"
              helpTopic="kpi-chart"
              action={
                isEditing && (
                  <button
                    type="button"
                    disabled={imageBusy || isSaving}
                    onClick={() => {
                      setImageDrafts((current) => ({
                        ...current,
                        [`${slug}|${v.kpis[0].id}`]: null,
                      }));
                      patchDraft({ kpis: v.kpis.slice(1) });
                    }}
                    className="text-sm text-destructive underline"
                  >
                    Remove KPI
                  </button>
                )
              }
            >
              <KpiImageEditor
                initiativeSlug={initiative.slug}
                kpiId={v.kpis[0].id}
                key={`${v.kpis[0].id}-${isEditing}`}
                editable={isEditing && !isSaving}
                onDraftChange={(row) =>
                  setImageDrafts((current) => ({ ...current, [`${slug}|${v.kpis[0].id}`]: row }))
                }
                onFileUploaded={trackImage}
                onBusyChange={setImageBusy}
                onImageChanged={refreshPreview}
                {...(isEditing ? { onSuggestTitle: updateKpiName } : {})}
              />
              <div className="mt-4">
                <label
                  htmlFor="kpi-title"
                  className="mb-1 block text-xs font-bold uppercase tracking-wider text-muted-foreground"
                >
                  KPI title
                </label>
                <KpiTitleInput
                  value={v.kpis[0].name}
                  onChange={updateKpiName}
                  disabled={!isEditing}
                />
                <p className="mt-1 text-xs text-muted-foreground/80">
                  Shown as the green heading above the chart on the slide. Leave blank to show just
                  “KPI”.
                </p>
              </div>
            </SectionCard>
          )}

          {/* Slide preview */}
          <SectionCard
            title="Slide Preview"
            action={
              <button
                type="button"
                onClick={refreshPreview}
                className="flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-xs font-semibold text-foreground hover:bg-muted"
              >
                <RefreshCw size={12} className={isRefreshingPreview ? "animate-spin" : ""} />{" "}
                Refresh preview
              </button>
            }
          >
            <div
              className="overflow-hidden rounded-lg border border-border bg-black/5"
              style={{ aspectRatio: "16 / 9" }}
            >
              <ScaledSlide className="h-full w-full" background="#f1f1f1">
                <InitiativeSlide
                  key={previewKey}
                  initiative={v}
                  index={0}
                  total={1}
                  quarterLabel={quarterLabel}
                />
              </ScaledSlide>
            </div>
          </SectionCard>

          <div className="mt-10 flex justify-end">
            <EditToggle />
          </div>
        </div>
      </div>
    </KpiImageDraftContext.Provider>
  );
}

function SectionCard({
  title,
  children,
  onAdd,
  addLabel = "Add row",
  action,
  helpTopic,
}: {
  title: string;
  children: React.ReactNode;
  onAdd?: () => void;
  /** Text of the add button (defaults to "Add row"). */
  addLabel?: string;
  /** Custom control rendered in the card header, in place of "Add row". */
  action?: React.ReactNode;
  /** Links a question mark in the heading to the matching guide topic. */
  helpTopic?: HelpTopicId;
}) {
  return (
    <section className="mt-10">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="kicker flex items-center gap-1.5">
          {title}
          {helpTopic && <HelpHint topic={helpTopic} label={`How ${title} works`} />}
        </h2>
        {action}
      </div>
      <div className="rounded-lg border border-border bg-card p-4 shadow-card">
        {children}
        {onAdd && (
          <button
            type="button"
            onClick={onAdd}
            className="mt-3 flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-xs font-semibold text-foreground hover:bg-muted"
          >
            <Plus size={12} /> {addLabel}
          </button>
        )}
      </div>
    </section>
  );
}

function CellInput({
  value,
  onChange,
  placeholder,
  disabled,
  alert,
  trailing,
  onTab,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  disabled?: boolean;
  /** Renders the text in red to flag an at-risk date. */
  alert?: boolean;
  /** Optional control rendered to the right of the field, inside the cell. */
  trailing?: React.ReactNode;
  /** Tab / Shift+Tab handler, used for Current Results indenting. */
  onTab?: (shift: boolean) => void;
}) {
  const ref = useSyncedFieldValue<HTMLInputElement>(value);
  const field = (
    <input
      ref={ref}
      defaultValue={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => {
        if (onTab && e.key === "Tab" && !e.altKey && !e.ctrlKey && !e.metaKey) {
          e.preventDefault();
          onTab(e.shiftKey);
          return;
        }
        keepSpaceInField(e);
      }}
      placeholder={placeholder}
      disabled={disabled}
      spellCheck={true}
      autoCorrect="off"
      autoCapitalize="off"
      lang="en"
      className={`w-full rounded border border-transparent bg-transparent px-2 py-1 text-sm hover:border-border focus:border-primary focus:bg-background focus:outline-none focus:ring-1 focus:ring-primary/30 disabled:cursor-default disabled:hover:border-transparent ${
        alert ? "font-semibold text-destructive" : ""
      }`}
    />
  );
  if (!trailing) return field;
  return (
    <span className="flex items-center gap-1">
      {field}
      {trailing}
    </span>
  );
}

/** Single-value text cell that wraps onto extra lines and grows in height. */
function WrapCellInput({
  value,
  onChange,
  placeholder,
  disabled,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  disabled?: boolean;
}) {
  const ref = useSyncedFieldValue<HTMLTextAreaElement>(value);
  const fit = (el: HTMLTextAreaElement | null) => {
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  };
  useEffect(() => fit(ref.current), [value, ref]);
  useRefitOnWidthChange(ref);
  return (
    <textarea
      ref={ref}
      rows={1}
      defaultValue={value}
      onChange={(e) => {
        fit(e.currentTarget);
        onChange(e.target.value);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.preventDefault();
        keepSpaceInField(e);
      }}
      placeholder={placeholder}
      disabled={disabled}
      spellCheck={true}
      autoCorrect="off"
      autoCapitalize="off"
      lang="en"
      className="block w-full resize-none overflow-hidden break-words rounded border border-transparent bg-transparent px-2 py-1 text-sm hover:border-border focus:border-primary focus:bg-background focus:outline-none focus:ring-1 focus:ring-primary/30 disabled:cursor-default disabled:hover:border-transparent"
    />
  );
}

/** Per-row switch that flips the Timing text between normal and red. */
function TimingAlertToggle({ active, onToggle }: { active: boolean; onToggle: () => void }) {
  return (
    <span className="inline-flex flex-col items-center gap-0.5">
      <button
        type="button"
        role="switch"
        onClick={onToggle}
        aria-checked={active}
        title={active ? "Show timing in normal color" : "Show timing in red"}
        aria-label={active ? "Show timing in normal color" : "Show timing in red"}
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-ring/40 ${
          active ? "bg-destructive" : "bg-muted hover:bg-border"
        }`}
      >
        <span
          className={`inline-block h-4 w-4 rounded-full bg-background shadow-card transition-transform ${
            active ? "translate-x-[18px]" : "translate-x-[2px]"
          }`}
        />
      </button>
    </span>
  );
}

/** Editable KPI heading shown above the chart on the presenter slide. */
function KpiTitleInput({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
}) {
  const ref = useSyncedFieldValue<HTMLInputElement>(value);
  return (
    <input
      ref={ref}
      id="kpi-title"
      defaultValue={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={keepSpaceInField}
      disabled={disabled}
      maxLength={200}
      spellCheck={true}
      autoCorrect="off"
      autoCapitalize="off"
      lang="en"
      placeholder="e.g. NVA tasks reduced (%)"
      className="w-full rounded-md border border-input bg-background px-2 py-1.5 text-sm font-semibold text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:border-transparent disabled:bg-transparent disabled:px-0"
    />
  );
}

function LeaderInput({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
}) {
  const ref = useSyncedFieldValue<HTMLInputElement>(value);
  return (
    <input
      ref={ref}
      defaultValue={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={keepSpaceInField}
      disabled={disabled}
      spellCheck={true}
      autoCorrect="off"
      autoCapitalize="off"
      lang="en"
      className="min-w-0 max-w-full flex-1 rounded-md border border-input bg-background px-2 py-1 font-semibold focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:border-transparent disabled:bg-transparent disabled:px-0 sm:flex-none"
    />
  );
}

/**
 * Keeps a text field's own buffer authoritative while the user types: React
 * only writes the DOM value back when the field is not focused and the value
 * genuinely diverged. A controlled value that gets rewritten mid-keystroke is
 * what snaps the caret to the end of the text, so we avoid rewriting entirely
 * while the field has focus.
 */
function useSyncedFieldValue<T extends HTMLInputElement | HTMLTextAreaElement>(value: string) {
  const ref = useRef<T | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (document.activeElement === el) return;
    if (el.value !== value) el.value = value;
  }, [value]);
  return ref;
}

/**
 * Stops an ancestor or host-injected key handler from swallowing the space bar
 * inside an editor field (seen in embedded browsers), which otherwise drops the
 * keystroke and leaves the caret misplaced.
 */
function keepSpaceInField(e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) {
  if (e.key === " " || e.key === "Spacebar" || e.code === "Space") {
    e.stopPropagation();
    e.nativeEvent.stopImmediatePropagation();
  }
}

function CompactStatus({
  value,
  onChange,
  disabled,
  grid,
}: {
  value: RowStatus;
  onChange: (s: RowStatus) => void;
  disabled?: boolean;
  /** Lay the four icons out 2x2 to keep the column narrow. */
  grid?: boolean;
}) {
  const opts: Status[] = ["on_track", "complete", "at_risk", "stopped"];
  return (
    <div className={grid ? "grid w-max grid-cols-2 gap-1" : "flex items-center gap-1"}>
      {/* "No status" is only offered while editing (or shown when a row has none). */}
      {(!disabled || value === "none") && (
        <button
          type="button"
          onClick={() => !disabled && onChange("none")}
          disabled={disabled}
          className={`order-last rounded p-1 transition ${value === "none" ? "bg-foreground/10 ring-1 ring-foreground/30" : "opacity-40 hover:opacity-100"} ${disabled ? "cursor-default" : ""}`}
          title={NO_STATUS_LABEL}
        >
          <NoStatusIcon size={18} />
        </button>
      )}
      {opts.map((s) => (
        <button
          key={s}
          type="button"
          onClick={() => !disabled && onChange(s)}
          disabled={disabled}
          className={`rounded p-1 transition ${value === s ? "bg-foreground/10 ring-1 ring-foreground/30" : "opacity-40 hover:opacity-100"} ${disabled ? "cursor-default" : ""}`}
          title={s}
        >
          <StatusIcon status={s} size={18} />
        </button>
      ))}
    </div>
  );
}

function AutoTextarea({
  value,
  onChange,
  disabled,
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
  className?: string;
}) {
  const ref = useSyncedFieldValue<HTMLTextAreaElement>(value);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value, ref]);
  useRefitOnWidthChange(ref);
  return (
    <textarea
      ref={ref}
      rows={1}
      defaultValue={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={keepSpaceInField}
      disabled={disabled}
      spellCheck
      autoCorrect="off"
      autoCapitalize="off"
      lang="en"
      className={className}
    />
  );
}

/** Re-fit an auto-growing textarea's height whenever its width changes (e.g. narrower screens). */
function useRefitOnWidthChange(ref: { current: HTMLTextAreaElement | null }) {
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    let lastWidth = el.clientWidth;
    const observer = new ResizeObserver(() => {
      if (el.clientWidth === lastWidth) return;
      lastWidth = el.clientWidth;
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight}px`;
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
}
