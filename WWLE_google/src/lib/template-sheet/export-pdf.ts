import { jsPDF } from "jspdf";
import autoTable, { type CellDef, type RowInput } from "jspdf-autotable";
import { SHEET_COLUMNS, type PillarSheet } from "./build";

const GREEN_BAND = [216, 228, 188] as const;
const HEADER_BLUE = [68, 84, 106] as const;
const TEXT_BLUE = [31, 56, 100] as const;
const BORDER = [120, 130, 140] as const;

/** Column widths in points, summing to the printable width of a landscape A4. */
const COLUMN_WIDTHS = [18, 150, 62, 220, 72, 50, 58, 92, 60];

/** Fits an image inside a box, keeping its shape. Returns null when there is no room. */
export function placeImage(
  image: { width: number; height: number },
  maxWidth: number,
  maxHeight: number,
): { width: number; height: number } | null {
  if (maxWidth <= 4 || maxHeight <= 4 || image.width <= 0 || image.height <= 0) return null;
  const scale = Math.min(maxWidth / image.width, maxHeight / image.height);
  return { width: image.width * scale, height: image.height * scale };
}

const KPI_CELL_WIDTH = 402;
const KPI_PAD = 4;
const KPI_MAX_HEIGHT = 240;

/** Height of the Pillar KPIs box so the picture fills it with no empty space below. */
export function kpiBoxHeight(image: { width: number; height: number } | undefined): number {
  if (!image) return 65;
  const box = placeImage(image, KPI_CELL_WIDTH - 2 * KPI_PAD, KPI_MAX_HEIGHT);
  return box ? box.height + 2 * KPI_PAD : 65;
}

function bandTable(pdf: jsPDF, sheet: PillarSheet, startY: number): number {
  autoTable(pdf, {
    startY,
    margin: { left: 24, right: 24 },
    theme: "grid",
    styles: {
      font: "helvetica",
      fontSize: 8,
      fontStyle: "bold",
      textColor: [...TEXT_BLUE],
      fillColor: [...GREEN_BAND],
      lineColor: [...BORDER],
      lineWidth: 0.5,
      valign: "top",
      cellPadding: 4,
    },
    body: [
      [
        { content: sheet.functionLabel, styles: { halign: "left" as const } },
        { content: sheet.pillarName, styles: { halign: "center" as const } },
      ],
      [
        {
          content: `Pillar Goal Statement: ${sheet.goalStatement || ""}`.trim(),
          styles: {
            halign: "left" as const,
            valign: "top" as const,
            fontStyle: "bold" as const,
            minCellHeight: 65,
          },
        },
        {
          content: sheet.kpiImage ? "" : "Pillar KPIs:",
          styles: {
            halign: "left" as const,
            valign: "top" as const,
            fontStyle: "bold" as const,
            minCellHeight: kpiBoxHeight(sheet.kpiImage),
          },
        },
      ],

    ],
    columnStyles: { 0: { cellWidth: 380 }, 1: { cellWidth: 402 } },
    didDrawCell: (data) => {
      const image = sheet.kpiImage;
      if (!image || data.section !== "body" || data.row.index !== 1 || data.column.index !== 1) {
        return;
      }
      const pad = KPI_PAD;
      const top = data.cell.y + pad;
      const box = placeImage(image, data.cell.width - 2 * pad, data.cell.height - 2 * pad);
      if (!box) return;
      pdf.addImage(image.dataUrl, "PNG", data.cell.x + pad, top, box.width, box.height);
    },
  });
  const table = (pdf as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable;
  return table.finalY;
}

function bodyRows(sheet: PillarSheet): RowInput[] {
  const rows: RowInput[] = [];
  for (const initiative of sheet.initiatives) {
    initiative.rows.forEach((row, index) => {
      const cells: CellDef[] = [];
      if (index === 0) {
        const span = initiative.rows.length;
        cells.push(
          { content: String(initiative.number), rowSpan: span, styles: { halign: "center" } },
          {
            content: initiative.title,
            rowSpan: span,
            styles: { fontStyle: "bold", valign: "middle" },
          },
          {
            content: initiative.leader,
            rowSpan: span,
            styles: { halign: "center", valign: "middle" },
          },
        );
      }
      cells.push(
        { content: row.method },
        { content: row.controlItem, styles: { halign: "center" } },
        { content: row.leader, styles: { halign: "center" } },
        { content: row.timing, styles: { halign: "center" } },
        { content: row.supportingMembers },
        { content: row.signOffs },
      );
      rows.push(cells);
    });
  }
  return rows;
}

/** Renders every pillar sheet into one landscape PDF and triggers the download. */
export function exportTemplateSheetPdf(sheets: PillarSheet[], fileName: string): void {
  if (sheets.length === 0) throw new Error("There is nothing to export yet.");

  const pdf = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });

  sheets.forEach((sheet, index) => {
    if (index > 0) pdf.addPage("a4", "landscape");
    const afterBand = bandTable(pdf, sheet, 28);

    autoTable(pdf, {
      startY: afterBand,
      margin: { left: 24, right: 24, bottom: 28 },
      theme: "grid",
      head: [[...SHEET_COLUMNS]],
      body: bodyRows(sheet),
      headStyles: {
        fillColor: [...HEADER_BLUE],
        textColor: [255, 255, 255],
        fontStyle: "bold",
        fontSize: 7.5,
        halign: "center",
        valign: "middle",
      },
      styles: {
        font: "helvetica",
        fontSize: 7.5,
        textColor: [...TEXT_BLUE],
        lineColor: [...BORDER],
        lineWidth: 0.4,
        cellPadding: 3,
        overflow: "linebreak",
        valign: "top",
      },
      columnStyles: Object.fromEntries(COLUMN_WIDTHS.map((width, i) => [i, { cellWidth: width }])),
    });
  });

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
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
