import { useCallback, useRef, useState } from "react";
import { FileText, ImagePlus, Loader2, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { extensionFor } from "@/lib/intakeImages";
import { DOCUMENT_ACCEPT, isSupportedDocument } from "@/lib/documentIntake/readDocument";

export interface IntakeUpload {
  /** Storage path for a photo; "doc:<id>" for a deck, which stays in this browser tab. */
  path: string;
  previewUrl: string;
  name: string;
  kind?: "image" | "document";
  docId?: string;
  file?: File;
}

interface Props {
  uploads: IntakeUpload[];
  selectedPaths: string[];
  uploading: boolean;
  onFiles: (files: File[]) => void;
  /** PowerPoint files picked or dropped; they are read straight away, not kept in the tray. */
  onDocuments: (files: File[]) => void;
  onToggle: (path: string) => void;
  onRemove: (path: string) => void;
}

/** Drop / paste / pick area plus the tray of uploaded planning sheets. */
export function IntakeUploader({
  uploads,
  selectedPaths,
  uploading,
  onFiles,
  onDocuments,
  onToggle,
  onRemove,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const accept = useCallback(
    (fileList: FileList | null) => {
      const files = Array.from(fileList ?? []);
      const valid = files.filter((f) => extensionFor(f) !== null);
      const documents = files.filter((f) => !valid.includes(f) && isSupportedDocument(f));
      if (valid.length + documents.length !== files.length) {
        setError("Only PNG, JPG or WebP images, or PowerPoint, PDF, Word (.docx) or Excel (.xlsx) files, can be uploaded. Older .ppt, .doc and .xls files need to be saved in the newer format first.");
      } else {
        setError(null);
      }
      if (valid.length > 0) onFiles(valid);
      if (documents.length > 0) onDocuments(documents);
    },
    [onFiles, onDocuments],
  );

  return (
    <div className="space-y-4">
      <div
        tabIndex={0}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          accept(e.dataTransfer.files);
        }}
        onPaste={(e) => accept(e.clipboardData.files)}
        className={cn(
          "rounded-xl border-2 border-dashed p-8 text-center outline-none transition",
          dragging ? "border-primary bg-primary/5" : "border-border bg-muted/30",
        )}
      >
        {uploading ? (
          <p className="inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground">
            <Loader2 size={16} className="animate-spin" /> Uploading…
          </p>
        ) : (
          <>
            <ImagePlus size={28} className="mx-auto text-muted-foreground" />
            <p className="mt-2 text-sm font-semibold">
              Drop photos of the planning sheets, or a PowerPoint, PDF, Word or Excel file, here, paste a screenshot, or
            </p>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="mt-2 rounded-md bg-primary px-4 py-2 text-sm font-bold text-primary-foreground hover:opacity-90"
            >
              Choose files
            </button>
            <p className="mt-2 text-xs text-muted-foreground">
              PNG, JPG or WebP up to 20 MB each · PowerPoint (.pptx) up to 30 MB
            </p>
          </>
        )}
        <input
          ref={inputRef}
          type="file"
          accept={`image/png,image/jpeg,image/webp,${DOCUMENT_ACCEPT}`}
          multiple
          hidden
          onChange={(e) => {
            accept(e.target.files);
            e.target.value = "";
          }}
        />
      </div>
      {error && <p className="text-sm font-semibold text-destructive">{error}</p>}

      {uploads.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {uploads.map((u) => {
            const isSelected = selectedPaths.includes(u.path);
            return (
              <div
                key={u.path}
                className={cn(
                  "group relative overflow-hidden rounded-lg border-2",
                  isSelected ? "border-primary" : "border-border",
                )}
              >
                <button
                  type="button"
                  onClick={() => onToggle(u.path)}
                  className="block w-full"
                  title={isSelected ? "Deselect" : "Select for extraction"}
                >
                  {u.kind === "document" ? (
                    <span className="flex h-28 w-full flex-col items-center justify-center gap-1.5 bg-muted/40 px-2 text-center">
                      <FileText size={26} className="text-muted-foreground" />
                      <span className="line-clamp-2 break-all text-[11px] font-semibold">{u.name}</span>
                    </span>
                  ) : (
                    <img src={u.previewUrl} alt={u.name} className="h-28 w-full object-cover" />
                  )}
                </button>
                <button
                  type="button"
                  aria-label={u.kind === "document" ? "Remove file" : "Remove image"}
                  onClick={() => onRemove(u.path)}
                  className="absolute right-1 top-1 rounded bg-background/90 p-1 text-muted-foreground hover:text-destructive"
                >
                  <Trash2 size={13} />
                </button>
                {isSelected && (
                  <span className="absolute bottom-1 left-1 rounded bg-primary px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground">
                    Selected
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
