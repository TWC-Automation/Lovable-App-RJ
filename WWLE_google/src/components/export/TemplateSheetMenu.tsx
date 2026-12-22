import { useState } from "react";
import { FileSpreadsheet, FileText, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { sheetFileName, type PillarSheet } from "@/lib/template-sheet/build";
import { exportTemplateSheetPdf } from "@/lib/template-sheet/export-pdf";
import { exportTemplateSheetXlsx } from "@/lib/template-sheet/export-xlsx";

interface Props {
  /** Resolves the sheets to write; may fetch fresh data. */
  getSheets: () => Promise<PillarSheet[]> | PillarSheet[];
  /** File name stem, e.g. "TWC-WW-Planning-Template". */
  baseName: string;
  label?: string;
  className?: string;
}

export function TemplateSheetMenu({
  getSheets,
  baseName,
  label = "Template sheet",
  className,
}: Props) {
  const [busy, setBusy] = useState<"pdf" | "xlsx" | null>(null);

  const run = async (kind: "pdf" | "xlsx") => {
    if (busy) return;
    setBusy(kind);
    try {
      const sheets = await getSheets();
      if (kind === "pdf") {
        exportTemplateSheetPdf(sheets, sheetFileName(baseName, "pdf"));
      } else {
        await exportTemplateSheetXlsx(sheets, sheetFileName(baseName, "xlsx"));
      }
      toast.success(`Downloaded the ${kind === "pdf" ? "PDF" : "Excel"} template sheet`);
    } catch (err) {
      console.error(err);
      toast.error(err instanceof Error ? err.message : "Could not build the file");
    } finally {
      setBusy(null);
    }
  };

  const buttonClass =
    "inline-flex items-center gap-1.5 px-3 py-2 text-sm font-semibold transition hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60";

  return (
    <div className={cn("inline-flex items-center gap-2", className)}>
      <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      <div className="inline-flex overflow-hidden rounded-md border border-border">
        <button
          type="button"
          onClick={() => void run("pdf")}
          disabled={busy !== null}
          className={buttonClass}
        >
          {busy === "pdf" ? <Loader2 size={14} className="animate-spin" /> : <FileText size={14} />}
          PDF
        </button>
        <button
          type="button"
          onClick={() => void run("xlsx")}
          disabled={busy !== null}
          className={cn(buttonClass, "border-l border-border")}
        >
          {busy === "xlsx" ? (
            <Loader2 size={14} className="animate-spin" />
          ) : (
            <FileSpreadsheet size={14} />
          )}
          Excel
        </button>
      </div>
    </div>
  );
}
