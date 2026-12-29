import { createFileRoute, useBlocker } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Eye, Loader2, Sparkles, Upload } from "lucide-react";
import { toast } from "sonner";
import { AppHeader } from "@/components/AppHeader";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { IntakeUploader, type IntakeUpload } from "@/components/intake/IntakeUploader";
import { IntakeDraftCard } from "@/components/intake/IntakeDraftCard";
import { KpiSnipSection } from "@/components/intake/kpi-snip-section";
import { PillarDetailsSection } from "@/components/intake/pillar-details-section";
import type { KpiSnip } from "@/lib/initiativeIntake";
import { SourceImagePanel } from "@/components/intake/SourceImagePanel";
import { PublishDraftYearDialog } from "@/components/intake/PublishDraftYearDialog";
import { MissingSourcePicturesPanel } from "@/components/intake/MissingSourcePicturesPanel";
import { DraftHomePreviewDialog } from "@/components/intake/DraftHomePreviewDialog";
import { TemplateSheetMenu } from "@/components/export/TemplateSheetMenu";
import {
  draftFromDocumentPayload,
  draftFromPayload,
  newDocumentId,
  unresolvedCount,
  type IntakeDraft,
} from "@/lib/initiativeIntake";
import { IntakeProgress } from "@/components/intake/IntakeProgress";
import type { DocumentChunk } from "@/lib/documentIntake/chunking";
import { readChunks, readDocument, type ReadDocumentResult } from "@/lib/documentIntake/readDocument";
import type { IntakeDraftPayload } from "@/lib/initiative-intake-prompt";
import {
  applySnipToGroup,
  applyPillarDetailsToGroup,
  type PillarDetails,
  isPathInUse,
  replaceSourcePath,
  draftsToInitiatives,
  groupDraftsBySource,
  publishCounts,
  draftsWithMissingSource,
  groupMissingSources,
  publishState,
  type DraftRecord,
} from "@/lib/initiative-drafts";
import {
  deleteDraft,
  listDrafts,
  publishDraftYear,
  upsertDraft,
} from "@/lib/initiative-drafts.functions";
import { extractDocumentChunk, extractInitiativesFromImages } from "@/lib/initiative-intake.service";
import { deleteIntakeFiles, signedIntakeUrl, uploadIntakeFile } from "@/lib/intakeImages";
import { listPublishedSourcePaths } from "@/lib/published-export.functions";
import { fetchInitiatives, INITIATIVES_QUERY_KEY } from "@/lib/initiatives/service";
import { useAppState } from "@/lib/appState";
import {
  fetchPillarInfo,
  PILLAR_INFO_QUERY_KEY,
  pillarInfoMap,
  usePillarInfo,
} from "@/lib/pillar-info/service";
import { buildDraftSheets } from "@/lib/template-sheet/build";
import { attachKpiSnips } from "@/lib/kpi-snip";
import { CURRENT_TEMPLATE_BASE_NAME, getCurrentTemplateSheets } from "@/lib/template-sheet/current";

import { DraftAutosave } from "@/lib/draft-autosave";

const DRAFTS_QUERY_KEY = ["initiative_drafts"] as const;

export const Route = createFileRoute("/_authenticated/admin/initiative-builder")({
  head: () => ({
    meta: [
      { title: "Initiative Builder — Wonderful Way Level Enterprise (WW LE)" },
      {
        name: "description",
        content:
          "Admin tool that reads photographed planning sheets and turns them into a saved draft of next year's Wonderful Way initiatives.",
      },
      { property: "og:title", content: "Initiative Builder — Wonderful Way Level Enterprise (WW LE)" },
      {
        property: "og:description",
        content: "Build, preview and publish next year's initiatives from handwritten sheets.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: InitiativeBuilderPage,
});

function InitiativeBuilderPage() {
  const { user, isAdmin, loading } = useCurrentUser();
  const qc = useQueryClient();
  const listFn = useServerFn(listDrafts);
  const saveFn = useServerFn(upsertDraft);
  const removeFn = useServerFn(deleteDraft);
  const publishFn = useServerFn(publishDraftYear);
  const { data: appState } = useAppState();

  const [uploads, setUploads] = useState<IntakeUpload[]>([]);
  const [selectedPaths, setSelectedPaths] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [docRun, setDocRun] = useState<{ name: string; percent: number; message: string } | null>(
    null,
  );
  const [docNotes, setDocNotes] = useState<DocNotes | null>(null);
  const [records, setRecords] = useState<DraftRecord[]>([]);
  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);
  const [focusNote, setFocusNote] = useState<string | null>(null);
  const [targetYear, setTargetYear] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<string>("all");

  const [saveError, setSaveError] = useState<Error | null>(null);
  const saveFnRef = useRef(saveFn);
  saveFnRef.current = saveFn;
  const autosave = useRef<DraftAutosave | null>(null);
  if (!autosave.current)
    autosave.current = new DraftAutosave({
      save: (record) =>
        saveFnRef.current({
          data: {
            id: record.id || undefined,
            targetYear: record.targetYear,
            payload: record.draft,
            sourcePaths: record.sourcePaths,
          },
        }),
      saved: (record, id) => {
        setRecords((prev) => prev.map((r) => (r.draft.id === record.draft.id ? { ...r, id } : r)));
        void qc.invalidateQueries({ queryKey: DRAFTS_QUERY_KEY });
      },
      changed: () => {
        setSaving(autosave.current!.pending);
        setSaveError(autosave.current!.error);
      },
      failed: (error) => toast.error(error.message),
    });
  useBlocker({
    shouldBlockFn: () =>
      autosave.current!.pending &&
      !window.confirm("Draft changes have not finished saving. Leave and discard unsaved changes?"),
    enableBeforeUnload: () => autosave.current!.pending,
  });

  const draftsQuery = useQuery({
    queryKey: DRAFTS_QUERY_KEY,
    queryFn: () => listFn(),
    enabled: isAdmin,
  });

  // The saved draft is shared by all admins, so the server copy wins unless
  // this admin has edits that have not been written back yet.
  useEffect(() => {
    if (!draftsQuery.data) return;
    if (autosave.current!.pending) return;
    setRecords(draftsQuery.data);
  }, [draftsQuery.data]);

  const defaultYear = appState ? appState.currentYear + 1 : new Date().getUTCFullYear() + 1;
  useEffect(() => {
    if (targetYear !== null) return;
    const years = (draftsQuery.data ?? []).map((r) => r.targetYear);
    setTargetYear(years.length > 0 ? Math.max(...years) : defaultYear);
  }, [draftsQuery.data, defaultYear, targetYear]);

  const year = targetYear ?? defaultYear;
  const yearRecords = useMemo(() => records.filter((r) => r.targetYear === year), [records, year]);
  const drafts = useMemo(() => yearRecords.map((r) => r.draft), [yearRecords]);
  const groups = useMemo(() => groupDraftsBySource(yearRecords), [yearRecords]);

  // A tab disappears when every draft read from that sheet is discarded.
  useEffect(() => {
    if (activeTab !== "all" && !groups.some((g) => g.key === activeTab)) setActiveTab("all");
  }, [groups, activeTab]);

  const visibleRecords = useMemo(
    () =>
      activeTab === "all"
        ? yearRecords
        : (groups.find((g) => g.key === activeTab)?.records ?? yearRecords),
    [activeTab, groups, yearRecords],
  );

  const activeDraft = useMemo(
    () => drafts.find((d) => d.id === activeDraftId) ?? drafts[0] ?? null,
    [drafts, activeDraftId],
  );

  const queueSave = useCallback((record: DraftRecord) => autosave.current!.queue(record), []);
  useEffect(() => () => autosave.current!.dispose(), []);

  const handleFiles = useCallback(
    async (files: File[]) => {
      if (!user) return;
      setUploading(true);
      setError(null);
      try {
        const added: IntakeUpload[] = [];
        for (const file of files) {
          const path = await uploadIntakeFile(user.id, file);
          const previewUrl = (await signedIntakeUrl(path)) ?? "";
          added.push({ path, previewUrl, name: file.name });
        }
        setUploads((prev) => [...prev, ...added]);
        setSelectedPaths((prev) => [...prev, ...added.map((a) => a.path)]);
      } catch (e) {
        console.error(e);
        setError(e instanceof Error ? e.message : "Upload failed.");
      } finally {
        setUploading(false);
      }
    },
    [user],
  );

  const removeUpload = async (path: string) => {
    setUploads((prev) => prev.filter((u) => u.path !== path));
    setSelectedPaths((prev) => prev.filter((p) => p !== path));
    // Drafts made from this picture still show it, so only delete unused files.
    if (isPathInUse(records, path)) return;
    // Pictures frozen in a published copy back the Export downloads.
    const published = await listPublishedSourcePaths().catch(() => null);
    if (published && !published.includes(path)) await deleteIntakeFiles([path]);
  };

  const replaceSource = async (oldPath: string, file: File) => {
    if (!user) return;
    try {
      const newPath = await uploadIntakeFile(user.id, file);
      setRecords((prev) => {
        const now = new Date().toISOString();
        const updated = replaceSourcePath(prev, oldPath, newPath).map((r, i) =>
          r !== prev[i] ? { ...r, updatedAt: now } : r,
        );
        updated.forEach((r, i) => r !== prev[i] && queueSave(r));
        return updated;
      });
      toast.success("Source picture replaced.");
    } catch (e) {
      console.error(e);
      toast.error(e instanceof Error ? e.message : "Could not upload the picture.");
    }
  };

  const extract = async () => {
    if (selectedPaths.length === 0 || extracting) return;
    setExtracting(true);
    setError(null);
    try {
      const result = await extractInitiativesFromImages(selectedPaths);
      if (result.initiatives.length === 0) {
        setError("No initiative could be read from these images. Try a clearer photo.");
        return;
      }
      const created = result.initiatives.map((p) => draftFromPayload(p, selectedPaths));
      const newRecords: DraftRecord[] = created.map((draft) => ({
        id: "",
        targetYear: year,
        draft,
        sourcePaths: draft.sourcePaths,
        publishedSlug: null,
        publishedAt: null,
        updatedAt: new Date().toISOString(),
      }));
      setRecords((prev) => [...prev, ...newRecords]);
      setActiveDraftId(created[0].id);
      setActiveTab(selectedPaths.join("|"));
      // Save straight away: new reads should survive a reload even unreviewed.
      newRecords.forEach(queueSave);
      await autosave.current!.flush();
      toast.success(
        `Read ${created.length} initiative${created.length === 1 ? "" : "s"} into the ${year} draft. Review the highlighted items.`,
      );
    } catch (e) {
      console.error(e);
      setError(e instanceof Error ? e.message : "Could not read these images.");
    } finally {
      setExtracting(false);
    }
  };

  /** Adds drafts read from a document as new records (one tab per upload) and saves them. */
  const addDocumentDrafts = async (
    payloads: IntakeDraftPayload[],
    doc: { id: string; name: string },
  ) => {
    if (payloads.length === 0) return;
    const created = payloads.map((p) => draftFromDocumentPayload(p, doc));
    const newRecords: DraftRecord[] = created.map((draft) => ({
      id: "",
      targetYear: year,
      draft,
      sourcePaths: [],
      publishedSlug: null,
      publishedAt: null,
      updatedAt: new Date().toISOString(),
    }));
    setRecords((prev) => [...prev, ...newRecords]);
    setActiveDraftId(created[0].id);
    setActiveTab(`doc:${doc.id}`);
    newRecords.forEach(queueSave);
    await autosave.current!.flush();
  };

  const noteFromResult = (
    result: ReadDocumentResult,
    doc: { id: string; name: string },
    previous?: DocNotes,
  ): DocNotes => ({
    docId: doc.id,
    name: doc.name,
    drafts: (previous?.drafts ?? 0) + result.initiatives.length,
    totalSlides: result.totalSlides,
    skippedSlides: previous?.skippedSlides ?? result.skippedSlides,
    unplaced: [...new Set([...(previous?.unplaced ?? []), ...result.unplaced])],
    failureSummary: result.failureSummary,
    failedChunks: result.failedChunks,
    stoppedReason: result.stoppedReason,
  });

  const runDocument = async (file: File) => {
    const doc = { id: newDocumentId(), name: file.name };
    setDocRun({ name: file.name, percent: 0, message: "Reading the file…" });
    try {
      const result = await readDocument(file, {
        call: extractDocumentChunk,
        onProgress: (p) => setDocRun({ name: file.name, percent: p.percent, message: p.message }),
      });
      await addDocumentDrafts(result.initiatives, doc);
      setDocNotes(noteFromResult(result, doc));
      if (result.initiatives.length > 0) {
        toast.success(
          `Read ${result.initiatives.length} initiative${result.initiatives.length === 1 ? "" : "s"} from ${file.name}. Review the highlighted items.`,
        );
      } else if (result.failures.length === 0) {
        setError(`No initiative could be found in ${file.name}.`);
      }
    } catch (e) {
      console.error(e);
      setError(e instanceof Error ? e.message : `Could not read ${file.name}.`);
    } finally {
      setDocRun(null);
    }
  };

  const handleDocuments = async (files: File[]) => {
    if (extracting || docRun) return;
    setExtracting(true);
    setError(null);
    setDocNotes(null);
    try {
      for (const file of files) await runDocument(file);
    } finally {
      setExtracting(false);
    }
  };

  /** Last resort after the automatic attempts: send only the parts that still failed. */
  const retryFailedParts = async () => {
    const notes = docNotes;
    if (!notes || notes.failedChunks.length === 0 || extracting) return;
    setExtracting(true);
    setError(null);
    setDocRun({ name: notes.name, percent: 0, message: "Trying the missing parts again…" });
    try {
      const result = await readChunks(
        notes.failedChunks,
        {
          call: extractDocumentChunk,
          onProgress: (p) => setDocRun({ name: notes.name, percent: p.percent, message: p.message }),
        },
        { name: notes.name, totalSlides: notes.totalSlides, emptySlides: [] },
      );
      await addDocumentDrafts(result.initiatives, { id: notes.docId, name: notes.name });
      setDocNotes(noteFromResult(result, { id: notes.docId, name: notes.name }, notes));
    } catch (e) {
      console.error(e);
      setError(e instanceof Error ? e.message : "Could not read the missing parts.");
    } finally {
      setDocRun(null);
      setExtracting(false);
    }
  };

  const updateDraft = (next: IntakeDraft) => {
    setRecords((prev) => {
      const updated = prev.map((r) =>
        r.draft.id === next.id ? { ...r, draft: next, updatedAt: new Date().toISOString() } : r,
      );
      const changed = updated.find((r) => r.draft.id === next.id);
      if (changed) queueSave(changed);
      return updated;
    });
  };

  const updateGroupSnip = (ids: string[], snip: KpiSnip | null) => {
    setRecords((prev) => {
      const now = new Date().toISOString();
      const updated = applySnipToGroup(prev, ids, snip).map((r) =>
        ids.includes(r.draft.id) ? { ...r, updatedAt: now } : r,
      );
      for (const r of updated) if (ids.includes(r.draft.id)) queueSave(r);
      return updated;
    });
  };

  const updateGroupPillar = (ids: string[], details: Partial<PillarDetails>) => {
    setRecords((prev) => {
      const now = new Date().toISOString();
      const updated = applyPillarDetailsToGroup(prev, ids, details).map((r) =>
        ids.includes(r.draft.id) ? { ...r, updatedAt: now } : r,
      );
      for (const r of updated) if (ids.includes(r.draft.id)) queueSave(r);
      return updated;
    });
  };

  const discardDraft = async (record: DraftRecord) => {
    setRecords((prev) => prev.filter((r) => r.draft.id !== record.draft.id));
    const id = await autosave.current!.discard(record);
    if (!id) return;
    try {
      await removeFn({ data: { id } });
      await qc.invalidateQueries({ queryKey: DRAFTS_QUERY_KEY });
      if (record.publishedSlug) {
        toast.success("Draft removed. The published initiative stays on the home page.");
      }
    } catch (e) {
      console.error(e);
      toast.error(e instanceof Error ? e.message : "Could not remove the draft.");
    }
  };

  const pendingTotal = drafts.reduce((sum, d) => sum + unresolvedCount(d), 0);
  const counts = publishCounts(yearRecords);
  const alreadyPublished = yearRecords.some((r) => r.publishedSlug);
  const previewInitiatives = useMemo(() => draftsToInitiatives(drafts), [drafts]);

  const pillarInfo = usePillarInfo();

  // Check which source pictures no longer exist in storage.
  const allSourcePaths = useMemo(
    () => [
      ...new Set(
        yearRecords.flatMap((r) => [
          ...r.sourcePaths,
          ...(r.draft.pillarKpiSnip?.sourcePath ? [r.draft.pillarKpiSnip.sourcePath] : []),
        ]),
      ),
    ],
    [yearRecords],
  );
  const pathsKey = allSourcePaths.join("|");
  const [missingPaths, setMissingPaths] = useState<Set<string>>(new Set());
  useEffect(() => {
    let cancelled = false;
    const paths = pathsKey ? pathsKey.split("|") : [];
    void (async () => {
      const signed = await Promise.all(paths.map((p) => signedIntakeUrl(p)));
      if (!cancelled) setMissingPaths(new Set(paths.filter((_, i) => !signed[i])));
    })();
    return () => {
      cancelled = true;
    };
  }, [pathsKey, publishOpen]);
  const missingSourceTitles = useMemo(
    () => draftsWithMissingSource(yearRecords, missingPaths),
    [yearRecords, missingPaths],
  );
  const missingGroups = useMemo(
    () => groupMissingSources(yearRecords, missingPaths),
    [yearRecords, missingPaths],
  );

  const publishMut = useMutation({
    mutationFn: async (confirmYear: string) => {
      await autosave.current!.flush();
      return publishFn({ data: { targetYear: year, confirmYear } });
    },
    onSuccess: async (result) => {
      setPublishOpen(false);
      await Promise.all([
        qc.invalidateQueries({ queryKey: DRAFTS_QUERY_KEY }),
        qc.invalidateQueries({ queryKey: INITIATIVES_QUERY_KEY }),
        qc.invalidateQueries({ queryKey: PILLAR_INFO_QUERY_KEY }),
        qc.invalidateQueries({ queryKey: ["app_state"] }),
        qc.invalidateQueries({ queryKey: ["archived_quarters"] }),
      ]);
      const parts = [`${result.added} added`, `${result.updated} updated`];
      if (result.skipped.length > 0) parts.push(`${result.skipped.length} skipped`);
      toast.success(`${year} initiatives are live — ${parts.join(", ")}.`);
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Failed to publish"),
  });

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <AppHeader />
        <p className="mx-auto max-w-[1400px] px-6 py-12 text-muted-foreground">Loading…</p>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-background">
        <AppHeader />
        <div className="mx-auto max-w-[1000px] px-6 py-12">
          <h1 className="text-2xl font-black tracking-tight">Forbidden</h1>
          <p className="mt-2 text-muted-foreground">
            You need administrator access to build new initiatives.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      <div className="mx-auto max-w-[1400px] px-6 py-10">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="kicker">Admin</p>
            <h1 className="mt-1 text-3xl font-black tracking-tight">Initiative Builder</h1>
            <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
              Upload photos of the handwritten planning sheets. Everything you add is saved as the{" "}
              {year} draft, so you can come back later and other admins see the same draft. Nothing
              reaches the home page until you publish.
            </p>
          </div>
          <div className="flex flex-col items-end gap-2">
            <label className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
              Draft year
              <input
                type="number"
                min={2000}
                max={2100}
                value={year}
                onChange={(e) => setTargetYear(Number(e.target.value))}
                className="w-24 rounded-md border border-input bg-background px-2 py-1 text-sm font-semibold text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/30"
              />
            </label>
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              {saveError ? (
                <button
                  type="button"
                  onClick={() => void autosave.current!.flush().catch(() => undefined)}
                  className="text-destructive underline"
                >
                  Save failed - Retry
                </button>
              ) : saving ? (
                <>
                  <Loader2 size={12} className="animate-spin" /> Saving draft…
                </>
              ) : (
                <>
                  <Check size={12} className="text-primary" /> Draft saved
                </>
              )}
            </span>
            <TemplateSheetMenu
              label="Template – Current initiatives"
              baseName={CURRENT_TEMPLATE_BASE_NAME}
              getSheets={getCurrentTemplateSheets}
            />
          </div>
        </div>

        <section className="mt-8 rounded-xl border border-border bg-card p-6 shadow-sm">
          <h2 className="text-lg font-bold">1 · Upload sheets</h2>
          <p className="mb-4 mt-1 text-sm text-muted-foreground">
            Select the images that belong together: one sheet, several pages of one initiative, or a
            single sheet listing several initiatives.
          </p>
          <IntakeUploader
            uploads={uploads}
            selectedPaths={selectedPaths}
            uploading={uploading}
            onFiles={(files) => void handleFiles(files)}
            onDocuments={(files) => void handleDocuments(files)}
            onToggle={(path) =>
              setSelectedPaths((prev) =>
                prev.includes(path) ? prev.filter((p) => p !== path) : [...prev, path],
              )
            }
            onRemove={(path) => void removeUpload(path)}
          />
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void extract()}
              disabled={selectedPaths.length === 0 || extracting}
              className="inline-flex items-center gap-2 rounded-md bg-foreground px-4 py-2 text-sm font-bold text-background transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {extracting ? (
                <>
                  <Loader2 size={14} className="animate-spin" /> Reading images…
                </>
              ) : (
                <>
                  <Sparkles size={14} /> Read {selectedPaths.length || "no"} selected image
                  {selectedPaths.length === 1 ? "" : "s"}
                </>
              )}
            </button>
            <span className="text-xs text-muted-foreground">
              A sheet with several initiatives produces several drafts.
            </span>
          </div>
          {docRun && (
            <IntakeProgress
              fileName={docRun.name}
              percent={docRun.percent}
              message={docRun.message}
            />
          )}
          {error && <p className="mt-3 text-sm font-semibold text-destructive">{error}</p>}
          {docNotes && !docRun && (
            <DocumentReadNotes
              notes={docNotes}
              busy={extracting}
              onRetry={() => void retryFailedParts()}
              onDismiss={() => setDocNotes(null)}
            />
          )}
        </section>

        {draftsQuery.isLoading && (
          <p className="mt-8 text-sm text-muted-foreground">Loading the saved draft…</p>
        )}

        {yearRecords.length > 0 && (
          <section className="mt-8">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold">2 · Review, preview and publish</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {pendingTotal > 0
                    ? `${pendingTotal} item${pendingTotal === 1 ? "" : "s"} still need your review across ${yearRecords.length} draft${yearRecords.length === 1 ? "" : "s"}.`
                    : "Everything has been reviewed."}{" "}
                  {counts.skipped > 0 &&
                    `${counts.skipped} draft${counts.skipped === 1 ? "" : "s"} cannot be published yet.`}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <TemplateSheetMenu
                  label="Template – Drafts"
                  baseName="TWC-WW-Planning-Drafts"
                  getSheets={() =>
                    attachKpiSnips(buildDraftSheets(drafts, pillarInfoMap(pillarInfo)))
                  }
                />
                <button
                  type="button"
                  onClick={() => setPreviewOpen(true)}
                  className="inline-flex items-center gap-2 rounded-md border border-border px-4 py-2 text-sm font-bold hover:bg-muted"
                >
                  <Eye size={14} /> Preview {year} draft
                </button>
                <button
                  type="button"
                  onClick={() => setPublishOpen(true)}
                  disabled={counts.added + counts.updated === 0}
                  className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-bold text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Upload size={14} />
                  {alreadyPublished ? `Republish ${year}` : `Publish ${year} initiatives`}
                </button>
              </div>
            </div>

            <MissingSourcePicturesPanel groups={missingGroups} onReplace={replaceSource} />

            <div className="mt-5 grid gap-6 lg:grid-cols-[1fr_420px]">
              <div className="space-y-6">
                <div
                  role="tablist"
                  aria-label="Analysed sheets"
                  className="flex flex-wrap gap-2 rounded-lg border border-border bg-muted/40 p-1.5"
                >
                  {[
                    {
                      key: "all",
                      label: "All drafts",
                      count: yearRecords.length,
                      pending: pendingTotal,
                      missing: missingGroups.length > 0,
                    },
                    ...groups.map((g) => ({
                      key: g.key,
                      label: g.label,
                      count: g.records.length,
                      pending: g.pendingCount,
                      missing: g.records.some((r) =>
                        missingGroups.some((m) => m.draftIds.includes(r.draft.id)),
                      ),
                    })),
                  ].map((tab) => (
                    <button
                      key={tab.key}
                      type="button"
                      role="tab"
                      aria-selected={activeTab === tab.key}
                      onClick={() => setActiveTab(tab.key)}
                      className={
                        activeTab === tab.key
                          ? "inline-flex items-center gap-2 rounded-md bg-card px-3 py-1.5 text-xs font-bold shadow-sm"
                          : "inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-card/70"
                      }
                    >
                      {tab.label}
                      <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-bold">
                        {tab.count}
                      </span>
                      {tab.missing && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-destructive">
                          <span className="size-1.5 rounded-full bg-destructive" />
                          Picture missing
                        </span>
                      )}
                      {tab.pending > 0 && (
                        <span
                          aria-label={`${tab.pending} items need review`}
                          className="size-1.5 rounded-full bg-amber-500"
                        />
                      )}
                    </button>
                  ))}
                </div>
                {(activeTab === "all" ? groups : groups.filter((g) => g.key === activeTab)).map(
                  (group) => {
                    const first = group.records[0]?.draft;
                    if (!first || first.sourcePaths.length === 0) return null;
                    const withSnip = group.records.find((r) => r.draft.pillarKpiSnip)?.draft;
                    return (
                      <div
                        key={`snip-${group.key}`}
                        className="rounded-xl border border-border bg-card p-4 shadow-sm"
                      >
                        <PillarDetailsSection
                          category={first.category}
                          subgroup={first.subgroup}
                          pillarGoal={
                            group.records.find((r) => r.draft.pillarGoal.text.trim())?.draft
                              .pillarGoal ?? first.pillarGoal
                          }
                          onChange={(details) =>
                            updateGroupPillar(
                              group.records.map((r) => r.draft.id),
                              details,
                            )
                          }
                          onInspect={(flag) => {
                            setActiveDraftId(first.id);
                            setFocusNote(flag);
                          }}
                        />
                        <p className="mb-2 mt-4 text-sm font-bold">
                          Pillar KPIs{activeTab === "all" ? ` — ${group.label}` : ""}
                        </p>
                        <KpiSnipSection
                          snip={withSnip?.pillarKpiSnip}
                          sourcePaths={first.sourcePaths}
                          onChange={(next) =>
                            updateGroupSnip(
                              group.records.map((r) => r.draft.id),
                              next,
                            )
                          }
                        />
                      </div>
                    );
                  },
                )}
                {visibleRecords.map((record) => (
                  <IntakeDraftCard
                    key={record.draft.id}
                    draft={record.draft}
                    selected={activeDraft?.id === record.draft.id}
                    publishState={publishState(record)}
                    onSelect={() => setActiveDraftId(record.draft.id)}
                    onChange={updateDraft}
                    onRemove={() => void discardDraft(record)}
                    onInspect={(d, flag) => {
                      setActiveDraftId(d.id);
                      setFocusNote(flag);
                    }}
                  />
                ))}
              </div>
              <aside className="lg:sticky lg:top-24 lg:self-start">
                <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
                  <SourceImagePanel
                    paths={activeDraft?.sourcePaths ?? []}
                    focusNote={focusNote}
                    onReplace={(oldPath, file) => void replaceSource(oldPath, file)}
                  />
                </div>
              </aside>
            </div>
          </section>
        )}

        <DraftHomePreviewDialog
          open={previewOpen}
          onOpenChange={setPreviewOpen}
          targetYear={year}
          initiatives={previewInitiatives}
        />

        <PublishDraftYearDialog
          open={publishOpen}
          onOpenChange={setPublishOpen}
          targetYear={year}
          firstPublish={!alreadyPublished}
          added={counts.added}
          updated={counts.updated}
          skipped={counts.skipped}
          missingSourceTitles={missingSourceTitles}
          onFixMissing={() => {
            setPublishOpen(false);
            setTimeout(
              () =>
                document
                  .getElementById("missing-source-pictures")
                  ?.scrollIntoView({ behavior: "smooth", block: "start" }),
              150,
            );
          }}
          pending={publishMut.isPending}
          onConfirm={(confirmYear) => publishMut.mutate(confirmYear)}
        />
      </div>
    </div>
  );
}

interface DocNotes {
  docId: string;
  name: string;
  drafts: number;
  totalSlides: number;
  skippedSlides: number[];
  unplaced: string[];
  failureSummary: string[];
  failedChunks: DocumentChunk[];
  stoppedReason: string | null;
}

/** What the document read did and did not use, so nothing is dropped silently. */
function DocumentReadNotes({
  notes,
  busy,
  onRetry,
  onDismiss,
}: {
  notes: DocNotes;
  busy: boolean;
  onRetry: () => void;
  onDismiss: () => void;
}) {
  const failed = notes.failedChunks.length > 0;
  return (
    <div
      className={`mt-4 rounded-lg border p-4 text-sm ${failed ? "border-destructive/40 bg-destructive/5" : "border-border bg-muted/30"}`}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="font-semibold">
          {notes.name}: {notes.drafts} initiative{notes.drafts === 1 ? "" : "s"} read from{" "}
          {notes.totalSlides} slide{notes.totalSlides === 1 ? "" : "s"}.
        </p>
        <button
          type="button"
          onClick={onDismiss}
          className="shrink-0 text-xs font-semibold text-muted-foreground underline"
        >
          Dismiss
        </button>
      </div>
      {notes.skippedSlides.length > 0 && (
        <p className="mt-2 text-muted-foreground">
          No initiative content on slide{notes.skippedSlides.length === 1 ? "" : "s"}{" "}
          {notes.skippedSlides.join(", ")}. Those were skipped.
        </p>
      )}
      {notes.unplaced.length > 0 && (
        <div className="mt-2">
          <p className="font-semibold">Text that could not be placed. Please check it:</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5 text-muted-foreground">
            {notes.unplaced.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        </div>
      )}
      {failed && (
        <div className="mt-2">
          <p className="font-semibold text-destructive">
            Some parts could not be read after several automatic attempts:
          </p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            {notes.failureSummary.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <button
            type="button"
            onClick={onRetry}
            disabled={busy}
            className="mt-2 rounded-md border border-border bg-background px-3 py-1.5 text-xs font-bold hover:bg-muted disabled:opacity-50"
          >
            Try the missing parts again
          </button>
        </div>
      )}
    </div>
  );
}
