import { jsPDF } from "jspdf";
import type { SourcePage } from "@/lib/template-sheet/source-pages";
import { downloadPdf } from "@/lib/template-sheet/download";

const MAX_EDGE = 2000;

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not load source picture"));
    img.src = url;
  });
}

async function toJpeg(url: string): Promise<{ data: string; w: number; h: number } | null> {
  try {
    const img = await loadImage(url);
    const scale = Math.min(1, MAX_EDGE / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return { data: canvas.toDataURL("image/jpeg", 0.88), w: canvas.width, h: canvas.height };
  } catch {
    return null;
  }
}

/** One landscape page per source picture with a small caption above it. */
export async function exportSourceImagesPdf(
  pages: SourcePage[],
  signedUrls: Record<string, string | null>,
  fileName: string,
): Promise<void> {
  if (pages.length === 0) throw new Error("The published draft has no source pictures.");
  const pdf = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const margin = 24;

  for (const [index, page] of pages.entries()) {
    if (index > 0) pdf.addPage("a4", "landscape");
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(12);
    pdf.text(page.heading, margin, margin + 8);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);
    const caption = pdf.splitTextToSize(page.titles.join("  ·  "), pageW - margin * 2) as string[];
    pdf.text(caption.slice(0, 2), margin, margin + 24);
    pdf.text(`Source ${index + 1} of ${pages.length}`, pageW - margin, margin + 8, { align: "right" });

    const top = margin + 44;
    const boxW = pageW - margin * 2;
    const boxH = pageH - top - margin;
    const url = signedUrls[page.path];
    const image = url ? await toJpeg(url) : null;
    if (!image) {
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(16);
      pdf.text("Source photo missing", pageW / 2, top + boxH / 2 - 10, { align: "center" });
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(11);
      pdf.text(
        "In the Builder, use Replace source picture on this initiative, then publish again.",
        pageW / 2,
        top + boxH / 2 + 12,
        { align: "center" },
      );
      continue;
    }
    const scale = Math.min(boxW / image.w, boxH / image.h);
    const w = image.w * scale;
    const h = image.h * scale;
    pdf.addImage(image.data, "JPEG", margin + (boxW - w) / 2, top + (boxH - h) / 2, w, h);
  }

  downloadPdf(pdf, fileName);
}
