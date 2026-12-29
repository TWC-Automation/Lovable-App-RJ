/** The document types the Builder can read, and small helpers shared by the reader and the UI. */

export const DOCUMENT_EXTENSIONS = ["pptx", "pdf", "docx", "xlsx"] as const;
export type DocumentExtension = (typeof DOCUMENT_EXTENSIONS)[number];

export const DOCUMENT_ACCEPT = [
  ".pptx,.pdf,.docx,.xlsx",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
].join(",");

/** What one numbered piece of a file is called in messages. */
export type DocumentUnit = "slide" | "page" | "section" | "sheet";

export const UNIT_BY_EXTENSION: Record<DocumentExtension, DocumentUnit> = {
  pptx: "slide",
  pdf: "page",
  docx: "section",
  xlsx: "sheet",
};

export function extensionOf(name: string): string {
  return name.split(".").pop()?.toLowerCase() ?? "";
}

export function documentExtension(file: { name: string }): DocumentExtension | null {
  const ext = extensionOf(file.name);
  return (DOCUMENT_EXTENSIONS as readonly string[]).includes(ext) ? (ext as DocumentExtension) : null;
}

export function isSupportedDocument(file: { name: string }): boolean {
  return documentExtension(file) !== null;
}

export function stripDocumentExtension(name: string): string {
  return name.replace(/\.(pptx|pdf|docx|xlsx)$/i, "");
}

export const MAX_DOCUMENT_BYTES = 30 * 1024 * 1024;
/** More parts than this would take too long to read in one go. */
export const MAX_DOCUMENT_CHUNKS = 100;

export function unitPlural(unit: DocumentUnit, count: number): string {
  return count === 1 ? unit : `${unit}s`;
}
