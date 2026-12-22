import ExcelJS from "exceljs";
import { SHEET_COLUMNS, type PillarSheet } from "./build";

const GREEN = "FFD8E4BC";
const HEADER_BLUE = "FF44546A";
const TEXT_BLUE = "FF1F3864";

const COLUMN_WIDTHS = [5, 38, 16, 52, 18, 12, 14, 24, 16];

const THIN = { style: "thin" as const, color: { argb: "FF808A94" } };
const BORDER = { top: THIN, left: THIN, bottom: THIN, right: THIN };

export function safeSheetName(name: string): string {
  return name.replace(/[\\/*?:[\]]/g, " ").slice(0, 31).trim() || "Sheet";
}

/** Keeps worksheet names unique after Excel's 31-character truncation. */
function uniqueSheetName(name: string, used: Set<string>): string {
  const base = safeSheetName(name);
  if (!used.has(base)) {
    used.add(base);
    return base;
  }
  for (let i = 2; ; i++) {
    const suffix = ` (${i})`;
    const candidate = `${base.slice(0, 31 - suffix.length)}${suffix}`;
    if (!used.has(candidate)) {
      used.add(candidate);
      return candidate;
    }
  }
}

/** Writes one worksheet per pillar sub-category, mirroring the printed template. */
export async function exportTemplateSheetXlsx(
  sheets: PillarSheet[],
  fileName: string,
): Promise<void> {
  if (sheets.length === 0) throw new Error("There is nothing to export yet.");

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Wonderful Way Level Enterprise (WW LE)";
  const usedNames = new Set<string>();

  for (const sheet of sheets) {
    const ws = workbook.addWorksheet(uniqueSheetName(sheet.sheetTitle, usedNames));
    ws.views = [{ state: "frozen", ySplit: 3 }];
    COLUMN_WIDTHS.forEach((width, i) => {
      ws.getColumn(i + 1).width = width;
    });

    // Row 1: function label (left half) and pillar name (right half).
    ws.mergeCells(1, 1, 1, 4);
    ws.mergeCells(1, 5, 1, 9);
    ws.getCell(1, 1).value = sheet.functionLabel;
    ws.getCell(1, 5).value = sheet.pillarName;

    // Row 2: pillar goal statement and pillar KPIs.
    ws.mergeCells(2, 1, 2, 4);
    ws.mergeCells(2, 5, 2, 9);
    ws.getCell(2, 1).value = `Pillar Goal Statement: ${sheet.goalStatement}`.trim();
    ws.getCell(2, 5).value = sheet.kpiImage ? "" : "Pillar KPIs:";
    ws.getRow(2).height = 60;
    if (sheet.kpiImage) {
      const imageId = workbook.addImage({ base64: sheet.kpiImage.dataUrl, extension: "png" });
      // Columns E–I are about 84 characters ≈ 590px wide; the picture starts at the top of the box.
      const maxW = 560;
      const maxH = 175;
      const scale = Math.min(maxW / sheet.kpiImage.width, maxH / sheet.kpiImage.height);
      ws.addImage(imageId, {
        tl: { col: 4.05, row: 1.05 },
        ext: { width: sheet.kpiImage.width * scale, height: sheet.kpiImage.height * scale },
        editAs: "oneCell",
      });
      // Row height in points (px × 0.75) plus a thin gap, so no empty space sits below the picture.
      ws.getRow(2).height = Math.max(60, sheet.kpiImage.height * scale * 0.75 + 6);
    }

    for (const row of [1, 2]) {
      for (let col = 1; col <= 9; col++) {
        const cell = ws.getCell(row, col);
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: GREEN } };
        cell.font = { name: "Arial", size: 9, bold: true, color: { argb: TEXT_BLUE } };
        cell.alignment = { vertical: "top", wrapText: true };
        cell.border = BORDER;
      }
    }
    ws.getCell(1, 5).alignment = { horizontal: "center", vertical: "middle" };

    // Row 3: column header.
    const header = ws.getRow(3);
    header.values = [...SHEET_COLUMNS];
    header.height = 32;
    header.eachCell((cell) => {
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: HEADER_BLUE } };
      cell.font = { name: "Arial", size: 9, bold: true, color: { argb: "FFFFFFFF" } };
      cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
      cell.border = BORDER;
    });

    let rowIndex = 4;
    for (const initiative of sheet.initiatives) {
      const firstRow = rowIndex;
      for (const row of initiative.rows) {
        const target = ws.getRow(rowIndex);
        target.getCell(1).value = null;
        target.getCell(4).value = row.method;
        target.getCell(5).value = row.controlItem;
        target.getCell(6).value = row.leader;
        target.getCell(7).value = row.timing;
        target.getCell(8).value = row.supportingMembers;
        target.getCell(9).value = row.signOffs;
        for (let col = 1; col <= 9; col++) {
          const cell = target.getCell(col);
          cell.font = { name: "Arial", size: 9, color: { argb: TEXT_BLUE } };
          cell.alignment = {
            vertical: "middle",
            wrapText: true,
            horizontal: col === 4 || col === 8 ? "left" : "center",
          };
          cell.border = BORDER;
        }
        rowIndex += 1;
      }
      const lastRow = rowIndex - 1;
      ws.mergeCells(firstRow, 1, lastRow, 1);
      ws.mergeCells(firstRow, 2, lastRow, 2);
      ws.mergeCells(firstRow, 3, lastRow, 3);
      ws.getCell(firstRow, 1).value = initiative.number;
      ws.getCell(firstRow, 2).value = initiative.title;
      ws.getCell(firstRow, 3).value = initiative.leader;
      ws.getCell(firstRow, 2).font = {
        name: "Arial",
        size: 9,
        bold: true,
        color: { argb: TEXT_BLUE },
      };
      for (const col of [1, 2, 3]) {
        ws.getCell(firstRow, col).alignment = {
          vertical: "middle",
          horizontal: col === 2 ? "center" : "center",
          wrapText: true,
        };
      }
    }
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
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
