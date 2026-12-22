import { useEffect, useRef, useState } from "react";
import ReactCrop, { type Crop } from "react-image-crop";
import "react-image-crop/dist/ReactCrop.css";
import { Crop as CropIcon, Loader2, Trash2, X } from "lucide-react";
import type { KpiSnip } from "@/lib/initiativeIntake";
import { signedIntakeUrl } from "@/lib/intakeImages";

interface Props {
  snip: KpiSnip | null | undefined;
  sourcePaths: string[];
  onChange: (next: KpiSnip | null) => void;
}

/** Shows the auto-detected Pillar KPI picture and lets an admin adjust, draw or remove it. */
export function KpiSnipSection({ snip, sourcePaths, onChange }: Props) {
  const [url, setUrl] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [missing, setMissing] = useState(false);
  const path = snip?.sourcePath ?? sourcePaths[0];

  useEffect(() => {
    let cancelled = false;
    setUrl(null);
    setMissing(false);
    if (path)
      void signedIntakeUrl(path).then((u) => {
        if (cancelled) return;
        setUrl(u);
        setMissing(!u);
      });
    return () => {
      cancelled = true;
    };
  }, [path]);

  if (sourcePaths.length === 0 && !snip) return null;

  return (
    <div className="space-y-2 md:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
          Pillar KPI snip{" "}
          {snip && (
            <span className="ml-1 font-normal normal-case">
              · {snip.auto ? "Detected automatically" : "Adjusted by you"}
            </span>
          )}
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setEditing(true)}
            disabled={!url}
            className="inline-flex items-center gap-1 rounded-md border border-border px-3 py-1 text-xs font-bold hover:bg-muted disabled:opacity-50"
          >
            <CropIcon size={12} /> {snip ? "Adjust snip" : "Draw snip"}
          </button>
          {snip && (
            <button
              type="button"
              onClick={() => onChange(null)}
              className="inline-flex items-center gap-1 rounded-md border border-border px-3 py-1 text-xs font-bold hover:bg-muted"
            >
              <Trash2 size={12} /> Remove snip
            </button>
          )}
        </div>
      </div>
      {missing && (
        <p className="text-xs font-semibold text-muted-foreground">
          This source picture is no longer available. Use “Replace source picture” in the Source image panel.
        </p>
      )}
      {snip && url ? (
        <SnipPreview url={url} box={snip.box} />
      ) : (
        !snip && (
          <p className="text-xs text-muted-foreground">
            No KPI box was found on the photo. Use “Draw snip” to add one to the templates.
          </p>
        )
      )}
      {editing && url && path && (
        <SnipEditor
          url={url}
          initial={snip?.box}
          onCancel={() => setEditing(false)}
          onSave={(box) => {
            onChange({ sourcePath: path, box, auto: false });
            setEditing(false);
          }}
        />
      )}
    </div>
  );
}

function SnipPreview({ url, box }: { url: string; box: KpiSnip["box"] }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const sw = box.w * img.naturalWidth;
      const sh = box.h * img.naturalHeight;
      canvas.width = Math.max(1, Math.round(sw));
      canvas.height = Math.max(1, Math.round(sh));
      canvas
        .getContext("2d")
        ?.drawImage(img, box.x * img.naturalWidth, box.y * img.naturalHeight, sw, sh, 0, 0, canvas.width, canvas.height);
    };
    img.src = url;
  }, [url, box]);
  return (
    <canvas
      ref={canvasRef}
      className="max-h-48 max-w-full rounded border border-border bg-background object-contain"
    />
  );
}

function SnipEditor({
  url,
  initial,
  onCancel,
  onSave,
}: {
  url: string;
  initial?: KpiSnip["box"];
  onCancel: () => void;
  onSave: (box: KpiSnip["box"]) => void;
}) {
  const [crop, setCrop] = useState<Crop>(
    initial
      ? { unit: "%", x: initial.x * 100, y: initial.y * 100, width: initial.w * 100, height: initial.h * 100 }
      : { unit: "%", x: 50, y: 5, width: 45, height: 25 },
  );
  const [loaded, setLoaded] = useState(false);

  const save = () => {
    if (crop.width <= 0 || crop.height <= 0) return;
    onSave({ x: crop.x / 100, y: crop.y / 100, w: crop.width / 100, h: crop.height / 100 });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/60 p-4" role="dialog" aria-label="Adjust Pillar KPI snip">
      <div className="flex max-h-full w-full max-w-5xl flex-col gap-3 rounded-lg bg-background p-4 shadow-xl">
        <div className="flex items-center justify-between">
          <h3 className="font-bold">Drag the box around the Pillar KPI section</h3>
          <button type="button" onClick={onCancel} aria-label="Close" className="rounded p-1 hover:bg-muted">
            <X size={16} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-auto">
          {!loaded && <Loader2 className="mx-auto animate-spin" />}
          <ReactCrop crop={crop} onChange={(_, percent) => setCrop(percent)} keepSelection>
            <img src={url} alt="Source photo" onLoad={() => setLoaded(true)} className="max-h-[70vh] w-auto" />
          </ReactCrop>
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onCancel} className="rounded-md border border-border px-4 py-2 text-sm font-bold hover:bg-muted">
            Cancel
          </button>
          <button type="button" onClick={save} className="rounded-md bg-primary px-4 py-2 text-sm font-bold text-primary-foreground hover:opacity-90">
            Save
          </button>
        </div>
      </div>
    </div>
  );
}
