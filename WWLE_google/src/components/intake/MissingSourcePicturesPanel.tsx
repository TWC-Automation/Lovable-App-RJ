import { useState } from "react";
import { AlertTriangle, Loader2, Upload } from "lucide-react";
import type { MissingSourceGroup } from "@/lib/initiative-drafts";

interface Props {
  groups: MissingSourceGroup[];
  /** Uploads a new copy of a missing picture and re-links every draft using it. */
  onReplace: (oldPath: string, file: File) => Promise<void>;
}

/** One place to re-upload every source picture that was deleted from storage. */
export function MissingSourcePicturesPanel({ groups, onReplace }: Props) {
  if (groups.length === 0) return null;
  return (
    <div
      id="missing-source-pictures"
      className="mt-5 scroll-mt-24 rounded-xl border-2 border-destructive/50 bg-destructive/5 p-5"
    >
      <div className="flex items-center gap-2">
        <AlertTriangle size={18} className="text-destructive" />
        <h3 className="text-base font-bold">
          {groups.length} source picture{groups.length === 1 ? " is" : "s are"} missing
        </h3>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        Upload the original photo for each row below. The drafts are re-linked automatically; their
        text is not changed.
      </p>
      <ul className="mt-4 space-y-3">
        {groups.map((g, i) => (
          <MissingRow key={g.path} index={i + 1} group={g} onReplace={onReplace} />
        ))}
      </ul>
    </div>
  );
}

function MissingRow({
  index,
  group,
  onReplace,
}: {
  index: number;
  group: MissingSourceGroup;
  onReplace: Props["onReplace"];
}) {
  const [busy, setBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const handle = async (file: File | undefined) => {
    if (!file || busy) return;
    setBusy(true);
    try {
      await onReplace(group.path, file);
    } finally {
      setBusy(false);
    }
  };

  return (
    <li
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        void handle(e.dataTransfer.files[0]);
      }}
      className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-3 ${
        dragOver ? "border-primary ring-2 ring-primary" : "border-border"
      }`}
    >
      <div className="min-w-0">
        <p className="text-sm font-bold">Picture {index}</p>
        <p className="text-xs text-muted-foreground">Used by: {group.titles.join(", ")}</p>
      </div>
      <label className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-bold text-primary-foreground hover:opacity-90">
        {busy ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
        {busy ? "Uploading…" : "Upload picture"}
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="sr-only"
          disabled={busy}
          onChange={(e) => {
            void handle(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </label>
      <p className="basis-full text-[11px] text-muted-foreground">Or drag the photo onto this row.</p>
    </li>
  );
}
