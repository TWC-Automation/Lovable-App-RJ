import type { jsPDF } from "jspdf";

/** Saves a built jsPDF document through a temporary object URL. */
export function downloadPdf(pdf: jsPDF, fileName: string): void {
  const blob = new Blob([pdf.output("arraybuffer")], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.rel = "noopener";
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
