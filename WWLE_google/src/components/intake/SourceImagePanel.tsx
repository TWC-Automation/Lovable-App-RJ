import { useEffect, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { signedIntakeUrl } from "@/lib/intakeImages";

interface Props {
  paths: string[];
  /** Optional note telling the reviewer which flag they are checking. */
  focusNote?: string | null;
  /** Uploads a new copy of a missing picture and re-links its drafts. */
  onReplace?: (oldPath: string, file: File) => void;
}

/** Side-by-side source view: the original photo, zoomable, next to the drafts. */
export function SourceImagePanel({ paths, focusNote, onReplace }: Props) {
  const [urls, setUrls] = useState<{ path: string; url: string | null }[]>([]);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const signed = await Promise.all(paths.map((p) => signedIntakeUrl(p)));
      if (!cancelled) setUrls(paths.map((path, i) => ({ path, url: signed[i] ?? null })));
    })();
    return () => {
      cancelled = true;
    };
  }, [paths]);

  if (paths.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Select a draft to see the photo it was read from.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
          Source image{paths.length > 1 ? "s" : ""}
        </p>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Zoom out"
            onClick={() => setZoom((z) => Math.max(1, Math.round((z - 0.25) * 100) / 100))}
            className="rounded border border-border p-1 hover:bg-muted"
          >
            <Minus size={14} />
          </button>
          <span className="w-10 text-center text-xs font-semibold">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            aria-label="Zoom in"
            onClick={() => setZoom((z) => Math.min(4, Math.round((z + 0.25) * 100) / 100))}
            className="rounded border border-border p-1 hover:bg-muted"
          >
            <Plus size={14} />
          </button>
        </div>
      </div>
      {focusNote && (
        <p className="rounded-md bg-amber-100 px-3 py-2 text-xs font-semibold text-amber-900 dark:bg-amber-900/40 dark:text-amber-100">
          Checking: {focusNote}
        </p>
      )}
      <div className="max-h-[70vh] overflow-auto rounded-lg border border-border bg-muted/40 p-2">
        {urls.map(({ path, url }) =>
          url ? (
            <img
              key={path}
              src={url}
              alt="Uploaded planning sheet"
              style={{ width: `${zoom * 100}%` }}
              className="mb-2 max-w-none rounded"
            />
          ) : (
            <MissingPicture key={path} onReplace={onReplace && ((file) => onReplace(path, file))} />
          ),
        )}
      </div>
    </div>
  );
}

/** Shown when an uploaded picture was deleted from storage. */
export function MissingPicture({ onReplace }: { onReplace?: (file: File) => void }) {
  return (
    <div className="mb-2 space-y-2 rounded-md border border-dashed border-border bg-card p-4 text-sm">
      <p className="font-semibold">This source picture is no longer available.</p>
      {onReplace && (
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-border px-3 py-1.5 text-xs font-bold hover:bg-muted">
          Replace source picture
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onReplace(file);
              e.target.value = "";
            }}
          />
        </label>
      )}
    </div>
  );
}
