import { useRef, useState, useEffect } from "react";
import { Loader2, Sparkles, Trash2, Upload, Check } from "lucide-react";
import { dataUrlToBlob, uploadKpiFile, type KpiImageRow } from "@/lib/kpiImages";
import { idToken } from "@/integrations/firebase/client";
import { streamImage } from "@/lib/streamImage";
import { useKpiImage } from "@/hooks/useKpiImage";
import { CropDialog } from "./CropDialog";
import { StylizeFeedback, type FeedbackTurn } from "./StylizeFeedback";
import { SuggestTitleDialog } from "./SuggestTitleDialog";

interface Props {
  initiativeSlug: string;
  kpiId: string;
  /** When false the card is read-only; nothing can be uploaded, changed, or removed. */
  editable: boolean;
  /** Called whenever the stored KPI image changes, so previews can refresh. */
  onImageChanged?: () => void;
  onDraftChange: (row: KpiImageRow | null) => void;
  onFileUploaded: (path: string) => void;
  onBusyChange?: (busy: boolean) => void;
  /** Applies an AI-suggested KPI title to the editor's draft state. */
  onSuggestTitle?: (title: string) => void;
}

export function KpiImageEditor({
  initiativeSlug,
  kpiId,
  editable,
  onImageChanged,
  onSuggestTitle,
  onDraftChange,
  onFileUploaded,
  onBusyChange,
}: Props) {
  const { row, loading, setRow, urls } = useKpiImage(initiativeSlug, kpiId);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [stylizing, setStylizing] = useState(false);
  const [stylePreview, setStylePreview] = useState<string | null>(null);
  const [styleFinal, setStyleFinal] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [turns, setTurns] = useState<FeedbackTurn[]>([]);
  const [suggestion, setSuggestion] = useState<string | null>(null);
  const [suggesting, setSuggesting] = useState(false);
  const [suggestNote, setSuggestNote] = useState<string | null>(null);
  const [suggestOpen, setSuggestOpen] = useState(false);

  useEffect(() => {
    onBusyChange?.(uploading || stylizing);
  }, [uploading, stylizing, onBusyChange]);

  const stage = (next: KpiImageRow | null) => {
    setRow(next);
    onDraftChange(next);
    onImageChanged?.();
  };

  /** Asks the model to read a KPI title out of the given chart image. */
  const runSuggestTitle = async (path: string) => {
    setSuggesting(true);
    setSuggestion(null);
    setSuggestNote(null);
    try {
      const token = await idToken();
      if (!token) throw new Error("Your session expired — sign in again.");
      const res = await fetch("/api/kpi/suggest-title", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ imageUrl: path }),
      });
      if (!res.ok) {
        throw new Error((await res.text().catch(() => "")) || "Could not suggest a title.");
      }
      const payload = (await res.json()) as { title?: string | null };
      const title = payload.title?.trim();
      if (title) setSuggestion(title);
      else setSuggestNote("No title could be read from this image.");
    } catch (e) {
      setSuggestNote(e instanceof Error ? e.message : "Could not suggest a title.");
    } finally {
      setSuggesting(false);
    }
  };

  const closeSuggestDialog = () => {
    setSuggestOpen(false);
    setSuggestion(null);
    setSuggestNote(null);
  };

  const onFilePick = (file: File) => {
    setError(null);
    setPendingFile(file);
  };

  const ACCEPTED = ["image/png", "image/jpeg", "image/webp"];

  /** Shared entry point for dropped and pasted images; both open the crop dialog. */
  const acceptImageFile = (file: File | null | undefined) => {
    if (!editable) return;
    if (!file) return;
    if (!ACCEPTED.includes(file.type)) {
      setError("Unsupported file type — use a PNG, JPG, or WebP image.");
      return;
    }
    onFilePick(file);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (uploading) return;
    acceptImageFile(e.dataTransfer.files?.[0]);
  };

  const onPaste = (e: React.ClipboardEvent) => {
    if (uploading) return;
    const item = Array.from(e.clipboardData.items).find((i) => i.type.startsWith("image/"));
    if (!item) return;
    e.preventDefault();
    acceptImageFile(item.getAsFile());
  };

  const onCropConfirm = async (blob: Blob, ext: string) => {
    setError(null);
    setUploading(true);
    try {
      const url = await uploadKpiFile(initiativeSlug, kpiId, "original", blob, ext);
      onFileUploaded(url);
      stage({
        initiative_slug: initiativeSlug,
        kpi_id: kpiId,
        original_url: url,
        stylized_url: null,
        selected: "original",
      });
      setStylePreview(null);
      setStyleFinal(false);
      setPendingFile(null);
      setTurns([]);
      // Offer a title suggestion as part of the upload flow.
      if (onSuggestTitle) {
        setSuggestOpen(true);
        void runSuggestTitle(url);
      }
    } catch (e) {
      console.error(e);
      setError(e instanceof Error ? e.message : "Upload failed");
      throw e;
    } finally {
      setUploading(false);
    }
  };

  /**
   * Runs one stylize round. With `feedback` the request refines the current
   * stylized image; without it the original upload is restyled from scratch.
   */
  const runStylize = async (feedback?: string) => {
    if (!row?.original_url) return;
    const basePath = feedback ? (row.stylized_url ?? row.original_url) : row.original_url;
    setError(null);
    setStylizing(true);
    setStylePreview(null);
    setStyleFinal(false);
    let finalDataUrl: string | null = null;
    try {
      await streamImage(
        "/api/kpi/stylize",
        // storage path; the server resolves and signs it
        { imageUrl: basePath, ...(feedback ? { feedback } : {}) },
        (dataUrl, isFinal) => {
          setStylePreview(dataUrl);
          if (isFinal) {
            setStyleFinal(true);
            finalDataUrl = dataUrl;
          }
        },
      );
      if (finalDataUrl) {
        const blob = dataUrlToBlob(finalDataUrl);
        const url = await uploadKpiFile(initiativeSlug, kpiId, "stylized", blob, "png");
        onFileUploaded(url);
        stage({
          initiative_slug: initiativeSlug,
          kpi_id: kpiId,
          original_url: row.original_url,
          stylized_url: url,
          selected: row.selected,
        });
        if (feedback) {
          setTurns((t) => [
            ...t,
            { id: `${Date.now()}`, instruction: feedback, preview: finalDataUrl as string },
          ]);
        }
      }
    } catch (e) {
      console.error(e);
      setError(e instanceof Error ? e.message : "Stylize failed");
      throw e;
    } finally {
      setStylizing(false);
    }
  };

  const onStylize = () => {
    void runStylize().catch(() => {});
  };

  const onFeedback = async (instruction: string) => {
    await runStylize(instruction);
  };

  const chooseSelected = async (selected: "original" | "stylized") => {
    if (!row) return;
    setError(null);
    try {
      stage({ ...row, selected });
      onImageChanged?.();
    } catch (e) {
      console.error(e);
      setError(e instanceof Error ? e.message : "Failed to update selection");
    }
  };

  const onRemove = async () => {
    if (!row) return;
    if (
      !window.confirm(
        "Remove this chart when you save the initiative? The slide will fall back to the data chart.",
      )
    )
      return;
    setError(null);
    try {
      stage(null);
      setStylePreview(null);
      setStyleFinal(false);
      setTurns([]);
      setSuggestion(null);
      setSuggestNote(null);
      onImageChanged?.();
    } catch (e) {
      console.error(e);
      setError(e instanceof Error ? e.message : "Remove failed");
    }
  };

  if (loading) {
    return (
      <div className="rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground">
        Loading KPI image…
      </div>
    );
  }

  return (
    <div
      onDragOver={(e) => {
        if (!editable) return;
        e.preventDefault();
        if (!uploading) setIsDragging(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
        setIsDragging(false);
      }}
      onDrop={onDrop}
      onPaste={onPaste}
      tabIndex={0}
      className={`relative rounded-lg border bg-card p-4 shadow-card outline-none transition ${
        isDragging ? "border-primary ring-2 ring-primary/40" : "border-border"
      }`}
    >
      {isDragging && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-lg border-2 border-dashed border-primary bg-background/85 text-sm font-bold text-foreground">
          Drop image to upload
        </div>
      )}
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            KPI chart image
          </h3>
          {editable && (
            <p className="text-xs text-muted-foreground/70">
              Drop or paste a chart here. Image changes are applied with Save; Cancel discards them.
            </p>
          )}
        </div>
        {row && editable && (
          <button
            type="button"
            onClick={onRemove}
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-2.5 py-1 text-xs font-semibold text-muted-foreground hover:bg-muted hover:text-destructive"
          >
            <Trash2 size={12} /> Remove
          </button>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void onFilePick(f);
          e.target.value = "";
        }}
      />

      {!row &&
        (editable ? (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className="flex w-full flex-col items-center justify-center gap-2 rounded-md border-2 border-dashed border-border bg-background/50 px-6 py-10 text-sm font-semibold text-muted-foreground transition hover:border-primary hover:text-foreground disabled:opacity-50"
          >
            {uploading ? (
              <>
                <Loader2 className="animate-spin" size={20} /> Uploading…
              </>
            ) : (
              <>
                <Upload size={20} /> Click to upload a chart image
                <span className="text-xs font-normal text-muted-foreground/70">
                  PNG, JPG, or WebP
                </span>
              </>
            )}
          </button>
        ) : (
          <p className="rounded-md border border-dashed border-border bg-background/50 px-6 py-8 text-center text-xs text-muted-foreground">
            No chart image uploaded. Select Edit to upload one.
          </p>
        ))}

      {row && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <ImageCard
              label="Original upload"
              url={urls.original ?? ""}
              selected={row.selected === "original"}
              onSelect={() => chooseSelected("original")}
              disabled={!editable || !row.stylized_url}
            />
            <div className="flex flex-col overflow-hidden rounded-md border border-border bg-background">
              <div className="flex items-center justify-between border-b border-border px-3 py-2">
                <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Stylized (AI)
                </span>
                {editable && row.stylized_url && !stylizing && (
                  <button
                    type="button"
                    onClick={() => chooseSelected("stylized")}
                    disabled={row.selected === "stylized"}
                    className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-bold ${
                      row.selected === "stylized"
                        ? "bg-primary text-primary-foreground"
                        : "border border-border text-foreground hover:bg-muted"
                    }`}
                  >
                    {row.selected === "stylized" ? (
                      <>
                        <Check size={12} /> In use
                      </>
                    ) : (
                      "Use this"
                    )}
                  </button>
                )}
              </div>
              <div className="flex min-h-[180px] flex-1 items-center justify-center bg-neutral-50 p-2">
                {stylizing && !stylePreview ? (
                  <p className="p-6 text-center text-xs text-muted-foreground">
                    Generating a stylized version…
                  </p>
                ) : stylePreview ? (
                  <img
                    src={stylePreview}
                    alt="Stylized preview"
                    className={`max-h-72 w-full object-contain transition-[filter] duration-300 ${
                      styleFinal ? "" : "blur-lg"
                    }`}
                  />
                ) : row.stylized_url && urls.stylized ? (
                  <img
                    src={urls.stylized}
                    alt="Stylized chart"
                    className="max-h-72 w-full object-contain"
                  />
                ) : editable ? (
                  <div className="flex flex-col items-center gap-3 p-6 text-center">
                    <p className="text-xs text-muted-foreground">
                      Let AI redraw the chart in The Wonderful Company brand style.
                    </p>
                    <button
                      type="button"
                      onClick={onStylize}
                      disabled={stylizing}
                      className="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-1.5 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-50"
                    >
                      <Sparkles size={14} /> Generate stylized version
                    </button>
                  </div>
                ) : (
                  <p className="p-6 text-center text-xs text-muted-foreground">
                    No stylized version yet.
                  </p>
                )}
              </div>
              {stylizing && (
                <div className="flex items-center gap-2 border-t border-border px-3 py-2 text-xs text-muted-foreground">
                  <Loader2 className="animate-spin" size={12} /> Generating…
                </div>
              )}
            </div>
          </div>

          {editable && row.stylized_url && (
            <>
              <StylizeFeedback turns={turns} busy={stylizing} onSubmit={onFeedback} />
              {!stylizing && (
                <div className="flex items-center justify-between rounded-md border border-border bg-muted/40 px-3 py-2 text-xs">
                  <span className="text-muted-foreground">
                    Want to start over from the original upload?
                  </span>
                  <button
                    type="button"
                    onClick={onStylize}
                    className="inline-flex items-center gap-1.5 font-semibold text-foreground hover:text-primary"
                  >
                    <Sparkles size={12} /> Regenerate
                  </button>
                </div>
              )}
            </>
          )}

          <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
            {editable ? (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-50"
              >
                {uploading ? (
                  <>
                    <Loader2 className="animate-spin" size={12} /> Uploading…
                  </>
                ) : (
                  <>
                    <Upload size={12} /> Replace original
                  </>
                )}
              </button>
            ) : (
              <span />
            )}
            <span className="text-xs text-muted-foreground">
              {editable ? "Preview will use:" : "Presenter slide is using:"}{" "}
              <strong className="text-foreground">
                {row.selected === "stylized" && row.stylized_url ? "Stylized" : "Original"}
              </strong>
            </span>
          </div>
        </div>
      )}

      {error && (
        <p className="mt-3 rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {error}
        </p>
      )}

      {pendingFile && (
        <CropDialog
          file={pendingFile}
          onCancel={() => {
            if (!uploading) setPendingFile(null);
          }}
          onConfirm={onCropConfirm}
        />
      )}

      {onSuggestTitle && (
        <SuggestTitleDialog
          open={suggestOpen}
          loading={suggesting}
          suggestion={suggestion}
          note={suggestNote}
          onUse={(title) => {
            onSuggestTitle(title);
            closeSuggestDialog();
          }}
          onSkip={closeSuggestDialog}
        />
      )}
    </div>
  );
}

function ImageCard({
  label,
  url,
  selected,
  onSelect,
  disabled,
}: {
  label: string;
  url: string;
  selected: boolean;
  onSelect: () => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-col overflow-hidden rounded-md border border-border bg-background">
      <div className="flex items-center justify-between border-b border-border px-3 py-2">
        <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          {label}
        </span>
        {!disabled && (
          <button
            type="button"
            onClick={onSelect}
            disabled={selected}
            className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-bold ${
              selected
                ? "bg-primary text-primary-foreground"
                : "border border-border text-foreground hover:bg-muted"
            }`}
          >
            {selected ? (
              <>
                <Check size={12} /> In use
              </>
            ) : (
              "Use this"
            )}
          </button>
        )}
      </div>
      <div className="flex min-h-[180px] flex-1 items-center justify-center bg-neutral-50 p-2">
        <img src={url} alt={label} className="max-h-72 w-full object-contain" />
      </div>
    </div>
  );
}
