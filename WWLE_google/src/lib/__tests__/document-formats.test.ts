import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import ExcelJS from "exceljs";
import { readDocx } from "@/lib/documentIntake/docx";
import { readXlsx } from "@/lib/documentIntake/xlsx";
import { itemsToLines, readPdf } from "@/lib/documentIntake/pdf";
import { extractContent, readDocument } from "@/lib/documentIntake/readDocument";
import { planChunks, renderSlide, slideLabel } from "@/lib/documentIntake/chunking";
import { DocumentReadError } from "@/lib/documentIntake/pptx";
import {
  documentExtension,
  isSupportedDocument,
  stripDocumentExtension,
  unitPlural,
} from "@/lib/documentIntake/fileTypes";
import { DOCUMENT_PROMPT } from "@/lib/initiative-intake-prompt";

const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
const p = (t: string, extra = "") => `<w:p><w:pPr>${extra}</w:pPr><w:r><w:t>${t}</w:t></w:r></w:p>`;
const heading = (t: string) => p(t, '<w:pStyle w:val="Heading1"/>');
const pageBreak = '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
const table = (rows: string[][]) =>
  `<w:tbl>${rows
    .map((r) => `<w:tr>${r.map((c) => `<w:tc>${p(c)}</w:tc>`).join("")}</w:tr>`)
    .join("")}</w:tbl>`;

async function buildDocx(body: string): Promise<ArrayBuffer> {
  const zip = new JSZip();
  zip.file("word/document.xml", `<?xml version="1.0"?><w:document ${W}><w:body>${body}</w:body></w:document>`);
  return zip.generateAsync({ type: "arraybuffer" });
}

async function buildXlsx(sheets: { name: string; rows: (string | number)[][]; hidden?: boolean }[]) {
  const wb = new ExcelJS.Workbook();
  for (const s of sheets) {
    const ws = wb.addWorksheet(s.name);
    if (s.hidden) ws.state = "hidden";
    s.rows.forEach((r) => ws.addRow(r));
  }
  return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
}

/** A minimal valid one-or-more-page PDF; each line is [x, y, text]. */
function buildPdf(pages: [number, number, string][][]): Uint8Array {
  const objs: string[] = [];
  const kids = pages.map((_, i) => `${4 + i * 2} 0 R`).join(" ");
  objs.push("<< /Type /Catalog /Pages 2 0 R >>");
  objs.push(`<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`);
  objs.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  pages.forEach((lines, i) => {
    const content = lines.map(([x, y, t]) => `BT /F1 12 Tf ${x} ${y} Td (${t}) Tj ET`).join("\n");
    objs.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + i * 2} 0 R >>`,
    );
    objs.push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  });
  let out = "%PDF-1.4\n";
  const offsets: number[] = [];
  objs.forEach((o, i) => {
    offsets.push(out.length);
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
  offsets.forEach((o) => (out += `${String(o).padStart(10, "0")} 00000 n \n`));
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new TextEncoder().encode(out);
}

describe("file types", () => {
  it("recognises the four formats and strips the extension", () => {
    for (const n of ["a.pptx", "B.PDF", "c.docx", "d.XLSX"]) expect(isSupportedDocument({ name: n })).toBe(true);
    for (const n of ["a.ppt", "b.doc", "c.xls", "d.txt", "noext"]) expect(isSupportedDocument({ name: n })).toBe(false);
    expect(documentExtension({ name: "x.y.Docx" })).toBe("docx");
    expect(stripDocumentExtension("Plan 2027.xlsx")).toBe("Plan 2027");
    expect(unitPlural("sheet", 2)).toBe("sheets");
    expect(slideLabel([2, 3], "page")).toBe("pages 2–3");
    expect(slideLabel([4], "sheet")).toBe("sheet 4");
  });
});

describe("Word reader", () => {
  it("keeps paragraphs and tables in order and cuts sections at page breaks and headings", async () => {
    const buf = await buildDocx(
      p("Intro line") +
        heading("PHIL#1 – Reduce food waste") +
        p("Background text &amp; more") +
        table([
          ["Method", "Owner"],
          ["Partner with 10 partners", "Rivera"],
        ]) +
        pageBreak +
        heading("PHIL#2 – Volunteer hours") +
        p("Second background"),
    );
    const doc = await readDocx(buf, "plan.docx");
    expect(doc.unit).toBe("section");
    expect(doc.slides.map((s) => s.number)).toEqual([1, 2, 3]);
    const text = doc.slides.map(renderSlide).join("\n");
    expect(text).toContain("Intro line");
    expect(text).toContain("Background text & more");
    expect(text).toContain("Partner with 10 partners | Rivera");
    expect(text.indexOf("PHIL#1")).toBeLessThan(text.indexOf("PHIL#2"));
    expect(doc.slides[1].blocks[0]).toEqual({ kind: "text", text: "PHIL#1 – Reduce food waste" });
  });

  it("leaves out text deleted with tracked changes and does not read a table twice", async () => {
    const del = '<w:p><w:del w:id="1"><w:r><w:delText>OLD</w:delText><w:t>OLDTEXT</w:t></w:r></w:del><w:r><w:t>kept</w:t></w:r></w:p>';
    const doc = await readDocx(await buildDocx(del + table([["only cell"]])), "t.docx");
    const text = doc.slides.map(renderSlide).join("\n");
    expect(text).toContain("kept");
    expect(text).not.toContain("OLDTEXT");
    expect(text.match(/only cell/g)).toHaveLength(1);
  });

  it("reports files that are not Word documents or have no text", async () => {
    await expect(readDocx(new ArrayBuffer(0), "a.docx")).rejects.toThrow(DocumentReadError);
    await expect(readDocx(new TextEncoder().encode("hello").buffer, "a.docx")).rejects.toThrow(/valid \.docx/);
    await expect(readDocx(await buildDocx(""), "a.docx")).rejects.toThrow(/no text/);
  });

  it("splits a long unbroken text into several sections", async () => {
    const body = Array.from({ length: 130 }, (_, i) => p(`line ${i}`)).join("");
    const doc = await readDocx(await buildDocx(body), "long.docx");
    expect(doc.slides.length).toBe(3);
    expect(doc.slides.flatMap((s) => s.blocks).length).toBe(130);
  });
});

describe("Excel reader", () => {
  it("reads each visible sheet as a table with its name and skips hidden sheets", async () => {
    const buf = await buildXlsx([
      { name: "Food", rows: [["Method", "Owner", "Timing"], ["Partner", "Rivera", "Q2"], ["", "", ""]] },
      { name: "Secret", rows: [["x"]], hidden: true },
      { name: "People", rows: [["Volunteer hours", 8000]] },
    ]);
    const doc = await readXlsx(buf, "plan.xlsx");
    expect(doc.unit).toBe("sheet");
    expect(doc.slides).toHaveLength(2);
    const text = doc.slides.map(renderSlide).join("\n");
    expect(text).toContain("[Sheet: Food]");
    expect(text).toContain("Method | Owner | Timing");
    expect(text).toContain("Partner | Rivera | Q2");
    expect(text).toContain("Volunteer hours | 8000");
    expect(text).not.toContain("Secret");
  });

  it("marks an empty sheet as having no content and rejects bad files", async () => {
    const doc = await readXlsx(await buildXlsx([{ name: "Empty", rows: [] }, { name: "A", rows: [["x"]] }]), "a.xlsx");
    expect(planChunks(doc).emptySlides).toEqual([1]);
    await expect(readXlsx(new TextEncoder().encode("nope").buffer, "a.xlsx")).rejects.toThrow(/valid \.xlsx/);
    await expect(readXlsx(new ArrayBuffer(0), "a.xlsx")).rejects.toThrow(DocumentReadError);
  });
});

describe("PDF reader", () => {
  it("rebuilds lines and columns from positioned text, one piece per page", async () => {
    const pdf = buildPdf([
      [
        [72, 720, "PHIL#1 Reduce food waste"],
        [72, 700, "Method"],
        [300, 700, "Owner"],
        [72, 680, "Partner with partners"],
        [300, 680, "Rivera"],
      ],
      [[72, 720, "Second page text"]],
    ]);
    const doc = await readPdf(pdf, "plan.pdf");
    expect(doc.unit).toBe("page");
    expect(doc.slides).toHaveLength(2);
    const first = renderSlide(doc.slides[0]);
    expect(first.indexOf("PHIL#1")).toBeLessThan(first.indexOf("Method"));
    expect(first).toContain("Method | Owner");
    expect(first).toContain("Partner with partners | Rivera");
    expect(renderSlide(doc.slides[1])).toContain("Second page text");
  });

  it("explains that a PDF without text is a scan, and rejects non-PDF bytes", async () => {
    await expect(readPdf(buildPdf([[]]), "scan.pdf")).rejects.toThrow(/no selectable text/);
    await expect(readPdf(new TextEncoder().encode("not a pdf"), "a.pdf")).rejects.toThrow(/valid PDF/);
  });

  it("orders lines top to bottom and ignores blank items", () => {
    const item = (str: string, x: number, y: number) => ({ str, transform: [1, 0, 0, 1, x, y], width: str.length * 6 });
    expect(itemsToLines([item("low", 10, 100), item(" ", 10, 300), item("high", 10, 500)])).toEqual(["high", "low"]);
    expect(itemsToLines([item("Hel", 10, 100), item("lo", 28, 100)])).toEqual(["Hello"]);
  });
});

describe("any file type through the same pipeline", () => {
  it("dispatches by extension and tells the user what is supported", async () => {
    const file = (name: string, buf: ArrayBuffer | Uint8Array) => ({
      name,
      arrayBuffer: async () => (buf instanceof Uint8Array ? (buf.buffer as ArrayBuffer) : buf),
    });
    expect((await extractContent(file("a.docx", await buildDocx(p("x"))))).unit).toBe("section");
    expect((await extractContent(file("a.xlsx", await buildXlsx([{ name: "S", rows: [["x"]] }])))).unit).toBe("sheet");
    expect((await extractContent(file("a.pdf", buildPdf([[[72, 700, "x"]]])))).unit).toBe("page");
    await expect(extractContent(file("a.ppt", new ArrayBuffer(8)))).rejects.toThrow(/newer format/);
  });

  it("reads a Word file end to end with automatic retries and reports pages in the user's terms", async () => {
    const buf = await buildDocx(heading("PHIL#1 – Food") + p("text one") + pageBreak + heading("PHIL#2 – People") + p("text two"));
    let calls = 0;
    const result = await readDocument(
      { name: "plan.docx", arrayBuffer: async () => buf },
      {
        call: async (chunk) => {
          calls += 1;
          if (calls === 1) throw Object.assign(new Error("boom"), { retryable: true, status: 503, name: "ChunkError" });
          return {
            initiatives: chunk.slideNumbers.map((n) => ({
              sourceSlides: [n],
              title: { text: n === 1 ? "PHIL#1 – Food" : "PHIL#2 – People", uncertain: [] },
              methods: [],
              nextActions: [],
            })),
            skippedSlides: [],
            unplaced: [],
          } as never;
        },
        run: { retryDelaysMs: [0, 0, 0], sleep: async () => undefined },
      },
    );
    expect(result.unit).toBe("section");
    expect(result.totalSlides).toBe(2);
    expect(result.initiatives.map((i) => i.title.text)).toEqual(["PHIL#1 – Food", "PHIL#2 – People"]);
    expect(result.failures).toHaveLength(0);
  });

  it("tells the model about every format in the prompt", () => {
    for (const word of ["PDF", "Word", "Excel", "[Sheet: name]"]) expect(DOCUMENT_PROMPT).toContain(word);
  });
});
