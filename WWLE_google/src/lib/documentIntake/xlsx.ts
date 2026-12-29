/**
 * Reads a .xlsx workbook: every visible sheet becomes one numbered piece, with its rows as a
 * table (cells shown as Excel displays them). No layout is assumed.
 */

import { MAX_DOCUMENT_BYTES } from "./fileTypes";
import { DocumentReadError, type DeckContent, type DeckSlide } from "./pptx";

const MAX_SHEETS = 50;
const MAX_ROWS_PER_SHEET = 5_000;
const MAX_COLUMNS = 60;

export async function readXlsx(data: ArrayBuffer | Uint8Array, name: string): Promise<DeckContent> {
  if (data.byteLength === 0) throw new DocumentReadError("This file is empty.");
  if (data.byteLength > MAX_DOCUMENT_BYTES) {
    throw new DocumentReadError(`This file is larger than ${MAX_DOCUMENT_BYTES / 1024 / 1024} MB.`);
  }
  const { default: ExcelJS } = await import("exceljs");
  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(data instanceof Uint8Array ? (data as unknown as ArrayBuffer) : data);
  } catch {
    throw new DocumentReadError("This is not a valid .xlsx file. Save it as .xlsx and try again.");
  }

  const sheets = workbook.worksheets.filter((s) => s.state === "visible" || s.state === undefined);
  if (sheets.length === 0) throw new DocumentReadError("No sheets were found in this file.");
  if (sheets.length > MAX_SHEETS) {
    throw new DocumentReadError(`This workbook has more than ${MAX_SHEETS} sheets.`);
  }

  const units: DeckSlide[] = [];
  sheets.forEach((sheet, i) => {
    const rows: string[][] = [];
    let tooMany = false;
    sheet.eachRow({ includeEmpty: false }, (row) => {
      if (rows.length >= MAX_ROWS_PER_SHEET) {
        tooMany = true;
        return;
      }
      const cells: string[] = [];
      const last = Math.min(row.cellCount, MAX_COLUMNS);
      for (let c = 1; c <= last; c += 1) {
        let text = "";
        try {
          text = (row.getCell(c).text ?? "").replace(/\s*\n\s*/g, " ").trim();
        } catch {
          text = "";
        }
        cells.push(text);
      }
      while (cells.length > 0 && cells[cells.length - 1] === "") cells.pop();
      if (cells.length > 0) rows.push(cells);
    });
    if (tooMany) {
      throw new DocumentReadError(`Sheet "${sheet.name}" has more than ${MAX_ROWS_PER_SHEET} rows.`);
    }
    units.push({
      number: i + 1,
      blocks: rows.length > 0 ? [{ kind: "text", text: `[Sheet: ${sheet.name}]` }, { kind: "table", rows }] : [],
      notes: "",
      pictureCount: 0,
    });
  });
  return { name, unit: "sheet", slides: units };
}
