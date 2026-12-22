import { useCallback, useEffect, useRef, useState } from "react";
import ReactCrop, { centerCrop, makeAspectCrop, type Crop, type PixelCrop } from "react-image-crop";
import "react-image-crop/dist/ReactCrop.css";
import { Loader2, X } from "lucide-react";
import { canvasToPng, trimCanvas } from "@/lib/imageTrim";
import {
  ASPECT_VALUES,
  refitCropToAspect,
  WHOLE_IMAGE_CROP,
  type AspectChoice,
  type PercentCrop,
} from "@/lib/crop-aspect";

const ASPECT_OPTIONS: { value: AspectChoice; label: string }[] = [
  { value: "16:9", label: "16:9" },
  { value: "4:3", label: "4:3" },
  { value: "free", label: "Free" },
  { value: "whole", label: "Whole image" },
];

interface Props {
  file: File;
  onCancel: () => void;
  onConfirm: (blob: Blob, ext: string) => Promise<void> | void;
}

interface PreviewState {
  raw: { url: string; blob: Blob; width: number; height: number };
  trimmed: { url: string; blob: Blob; width: number; height: number };
}

export function CropDialog({ file, onCancel, onConfirm }: Props) {
  const [src, setSrc] = useState<string | null>(null);
  const [crop, setCrop] = useState<Crop>();
  const [completed, setCompleted] = useState<PixelCrop | null>(null);
  const [aspectChoice, setAspectChoice] = useState<AspectChoice>("free");
  const [maxWidth, setMaxWidth] = useState(1280);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<PreviewState | null>(null);
  const [building, setBuilding] = useState(false);
  const [trimEdges, setTrimEdges] = useState(true);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const aspect = ASPECT_VALUES[aspectChoice];

  useEffect(() => {
    const reader = new FileReader();
    reader.onload = () => setSrc(reader.result as string);
    reader.readAsDataURL(file);
  }, [file]);

  const onImageLoad = useCallback(
    (e: React.SyntheticEvent<HTMLImageElement>) => {
      const { width, height } = e.currentTarget;
      if (!aspect) {
        setCrop({ ...WHOLE_IMAGE_CROP });
        return;
      }
      setCrop(
        centerCrop(makeAspectCrop({ unit: "%", width: 90 }, aspect, width, height), width, height),
      );
    },
    [aspect],
  );

  /** Switching the aspect keeps the current selection's centre instead of resetting it. */
  const changeAspect = (next: AspectChoice) => {
    setAspectChoice(next);
    const image = imgRef.current;
    if (next === "whole") {
      setCrop({ ...WHOLE_IMAGE_CROP });
      return;
    }
    const nextAspect = ASPECT_VALUES[next];
    if (!nextAspect || !image) return;
    const base: PercentCrop =
      crop && crop.unit === "%"
        ? { unit: "%", x: crop.x, y: crop.y, width: crop.width, height: crop.height }
        : { ...WHOLE_IMAGE_CROP };
    setCrop(refitCropToAspect(base, nextAspect, image.width, image.height));
  };

  const releasePreview = (p: PreviewState | null) => {
    if (!p) return;
    URL.revokeObjectURL(p.raw.url);
    URL.revokeObjectURL(p.trimmed.url);
  };

  useEffect(() => () => releasePreview(preview), [preview]);

  const handlePreview = async () => {
    if (!completed || !imgRef.current) return;
    setError(null);
    setBuilding(true);
    try {
      const rawCanvas = renderCropCanvas(imgRef.current, completed, maxWidth);
      const trimmedCanvas = trimCanvas(rawCanvas);
      const rawBlob = await canvasToPng(rawCanvas);
      const trimmedBlob = trimmedCanvas === rawCanvas ? rawBlob : await canvasToPng(trimmedCanvas);
      setPreview({
        raw: {
          blob: rawBlob,
          url: URL.createObjectURL(rawBlob),
          width: rawCanvas.width,
          height: rawCanvas.height,
        },
        trimmed: {
          blob: trimmedBlob,
          url: URL.createObjectURL(trimmedBlob),
          width: trimmedCanvas.width,
          height: trimmedCanvas.height,
        },
      });
    } catch (e) {
      console.error(e);
      setError(e instanceof Error ? e.message : "Failed to crop image");
    } finally {
      setBuilding(false);
    }
  };

  const backToCrop = () => {
    releasePreview(preview);
    setPreview(null);
  };

  const handleSave = async () => {
    if (!preview) return;
    setError(null);
    setSaving(true);
    try {
      await onConfirm(trimEdges ? preview.trimmed.blob : preview.raw.blob, "png");
    } catch (e) {
      console.error(e);
      setError(e instanceof Error ? e.message : "Failed to save image");
      setSaving(false);
    }
  };

  const shown = preview ? (trimEdges ? preview.trimmed : preview.raw) : null;
  const trimAvailable = preview
    ? preview.trimmed.width !== preview.raw.width || preview.trimmed.height !== preview.raw.height
    : false;

  const cropWidthPx = completed ? Math.round(completed.width) : 0;
  const cropHeightPx = completed ? Math.round(completed.height) : 0;
  const outputWidth = cropWidthPx > 0 ? Math.min(maxWidth, cropWidthPx) : maxWidth;
  const outputHeight = cropWidthPx > 0 ? Math.round((outputWidth / cropWidthPx) * cropHeightPx) : 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onKeyDown={(e) => {
        // Only Cancel / X may close this dialog; Escape must not discard the image.
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-lg bg-card shadow-2xl">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div>
            <h3 className="text-sm font-bold text-foreground">
              {preview ? "Preview chart image" : "Crop & resize chart image"}
            </h3>
            <p className="text-xs text-muted-foreground">
              {preview
                ? "This is exactly what will be saved to the slide."
                : "Pick a shape, or crop freely — nothing is forced to 16:9."}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={saving}
            className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
            aria-label="Cancel"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex flex-1 items-center justify-center overflow-auto bg-neutral-100 p-4">
          {preview && shown ? (
            <img
              src={shown.url}
              alt="Chart image preview"
              className="max-h-[60vh] w-auto object-contain"
            />
          ) : src ? (
            <ReactCrop
              crop={crop}
              onChange={(c) => setCrop(c)}
              onComplete={(c) => setCompleted(c)}
              aspect={aspect}
              keepSelection
            >
              <img
                ref={imgRef}
                src={src}
                alt="Crop source"
                onLoad={onImageLoad}
                style={{ maxHeight: "60vh" }}
              />
            </ReactCrop>
          ) : (
            <Loader2 className="animate-spin text-muted-foreground" size={24} />
          )}
        </div>

        <div className="space-y-3 border-t border-border px-4 py-3">
          {!preview && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-semibold text-foreground">Shape</span>
              <div className="inline-flex overflow-hidden rounded-md border border-border">
                {ASPECT_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => changeAspect(opt.value)}
                    aria-pressed={aspectChoice === opt.value}
                    className={`px-2.5 py-1 font-semibold transition-colors ${
                      aspectChoice === opt.value
                        ? "bg-primary text-primary-foreground"
                        : "bg-background text-foreground hover:bg-muted"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <span className="text-muted-foreground">
                Any shape fits the slide — tall images are letterboxed, never cut off.
              </span>
            </div>
          )}

          {!preview && (
            <div>
              <div className="mb-1 flex items-center justify-between text-xs">
                <label htmlFor="kpi-crop-width" className="font-semibold text-foreground">
                  Max output width
                </label>
                <span className="text-muted-foreground">
                  {outputWidth} × {outputHeight} px
                </span>
              </div>
              <input
                id="kpi-crop-width"
                type="range"
                min={480}
                max={1920}
                step={20}
                value={maxWidth}
                onChange={(e) => setMaxWidth(Number(e.target.value))}
                className="w-full"
              />
            </div>
          )}

          {preview && shown && (
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <label className="inline-flex items-center gap-2 font-semibold text-foreground">
                <input
                  type="checkbox"
                  checked={trimEdges}
                  onChange={(e) => setTrimEdges(e.target.checked)}
                  disabled={saving}
                />
                Trim edges (removes white padding and leftover chart border lines)
              </label>
              <span className="text-muted-foreground">
                {shown.width} × {shown.height} px
                {trimAvailable
                  ? trimEdges
                    ? ` · untrimmed ${preview.raw.width} × ${preview.raw.height}`
                    : ` · trimmed ${preview.trimmed.width} × ${preview.trimmed.height}`
                  : " · nothing to trim"}
              </span>
            </div>
          )}

          {error && (
            <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onCancel}
              disabled={saving}
              className="rounded-md border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-50"
            >
              Cancel
            </button>
            {preview ? (
              <>
                <button
                  type="button"
                  onClick={backToCrop}
                  disabled={saving}
                  className="rounded-md border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-50"
                >
                  Back to crop
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                >
                  {saving ? (
                    <>
                      <Loader2 className="animate-spin" size={12} /> Saving…
                    </>
                  ) : (
                    "Use image"
                  )}
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handlePreview}
                disabled={building || !completed || completed.width < 4}
                className="inline-flex items-center gap-2 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              >
                {building ? (
                  <>
                    <Loader2 className="animate-spin" size={12} /> Preparing…
                  </>
                ) : (
                  "Preview"
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Renders the selected crop at the chosen output width. Edge trimming is left
 * to the caller so the user can compare trimmed and untrimmed previews.
 */
function renderCropCanvas(
  image: HTMLImageElement,
  crop: PixelCrop,
  maxWidth: number,
): HTMLCanvasElement {
  const scaleX = image.naturalWidth / image.width;
  const scaleY = image.naturalHeight / image.height;
  const sx = crop.x * scaleX;
  const sy = crop.y * scaleY;
  const sw = crop.width * scaleX;
  const sh = crop.height * scaleY;

  const outW = Math.min(maxWidth, Math.round(sw));
  const outH = Math.round((outW / sw) * sh);

  const canvas = document.createElement("canvas");
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas not supported");
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, outW, outH);
  ctx.drawImage(image, sx, sy, sw, sh, 0, 0, outW, outH);
  return canvas;
}
