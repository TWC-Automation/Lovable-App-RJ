/**
 * One call that takes an uploaded file and returns drafts: read it, split it, send the
 * parts with automatic retries, merge the answers. The Builder only needs this function and
 * a progress callback.
 */

import type { DocumentChunkResponse, IntakeDraftPayload } from "@/lib/initiative-intake-prompt";
import { planChunks, slideLabel, splitChunk, type DocumentChunk } from "./chunking";
import { mergeChunkResults } from "./merge";
import { flagTitlesNotFromOneLine } from "./verify";
import { DocumentReadError, readPptx, type DeckContent } from "./pptx";
import { readDocx } from "./docx";
import { readPdf } from "./pdf";
import { readXlsx } from "./xlsx";
import {
  DOCUMENT_ACCEPT,
  DOCUMENT_EXTENSIONS,
  MAX_DOCUMENT_CHUNKS,
  documentExtension,
  isSupportedDocument,
  stripDocumentExtension,
  type DocumentUnit,
} from "./fileTypes";
import {
  overallPercent,
  progressMessage,
  runChunks,
  type ChunkFailure,
  type RunOptions,
  type RunProgress,
  type RunStage,
} from "./runner";

export { DOCUMENT_ACCEPT, DOCUMENT_EXTENSIONS, isSupportedDocument, stripDocumentExtension };

export interface ReadProgress {
  stage: RunStage;
  /** 0–100. */
  percent: number;
  message: string;
}

export interface ReadDocumentResult {
  name: string;
  initiatives: IntakeDraftPayload[];
  totalSlides: number;
  /** What the numbers are: slides, pages, sections or sheets. */
  unit: DocumentUnit;
  /** Slides with no initiative content (empty, or judged to be cover/agenda slides). */
  skippedSlides: number[];
  /** Text the AI saw but could not place in a field. */
  unplaced: string[];
  /** Parts that could not be read even after all automatic attempts. */
  failures: ChunkFailure[];
  /** The same parts, ready to send again with `readChunks`. */
  failedChunks: DocumentChunk[];
  /** Human-readable summary of the failures, for display. */
  failureSummary: string[];
  stoppedReason: string | null;
}

const EMPTY_PROGRESS: RunProgress = {
  total: 0,
  done: 0,
  succeeded: 0,
  failed: 0,
  active: [],
  retrying: [],
  splitting: [],
};

export interface ReadDeps {
  call: (chunk: DocumentChunk, signal: AbortSignal) => Promise<DocumentChunkResponse>;
  onProgress?: (progress: ReadProgress) => void;
  run?: RunOptions;
}

const reporter = (deps: ReadDeps) => (stage: RunStage, progress: RunProgress = EMPTY_PROGRESS) =>
  deps.onProgress?.({
    stage,
    percent: overallPercent(stage, progress),
    message: progressMessage(stage, progress),
  });

/** Sends the given parts (with automatic retries) and merges what comes back. */
export async function readChunks(
  chunks: DocumentChunk[],
  deps: ReadDeps,
  meta: { name: string; totalSlides: number; emptySlides: number[]; unit?: DocumentUnit },
): Promise<ReadDocumentResult> {
  const report = reporter(deps);
  const run = await runChunks(chunks, deps.call, {
    split: splitChunk,
    ...deps.run,
    onProgress: (p) => {
      report("analysing", p);
      deps.run?.onProgress?.(p);
    },
  });

  const all = { ...EMPTY_PROGRESS, total: chunks.length, done: chunks.length };
  report("combining", all);
  const merged = mergeChunkResults(run.results);
  const skippedSlides = [...new Set([...meta.emptySlides, ...merged.skippedSlides])].sort((a, b) => a - b);
  const failedChunks = run.failures.map((f) => f.chunk);

  const unit = meta.unit ?? "slide";
  const result: ReadDocumentResult = {
    name: meta.name,
    unit,
    initiatives: flagTitlesNotFromOneLine(merged.initiatives, chunks),
    totalSlides: meta.totalSlides,
    skippedSlides,
    unplaced: merged.unplaced,
    failures: run.failures,
    failedChunks,
    failureSummary: run.failures.map(
      (f) => `Could not read ${slideLabel(f.slideNumbers, unit)} (${f.message}).`,
    ),
    stoppedReason: run.stoppedReason,
  };
  report("done", all);
  return result;
}

/** Reads a file of any supported type into numbered pieces of text. */
export async function extractContent(file: {
  name: string;
  arrayBuffer(): Promise<ArrayBuffer>;
}): Promise<DeckContent> {
  const ext = documentExtension(file);
  if (!ext) {
    throw new DocumentReadError(
      "Only PowerPoint (.pptx), PDF, Word (.docx) and Excel (.xlsx) files can be read here. Older .ppt, .doc and .xls files need to be saved in the newer format first.",
    );
  }
  const data = await file.arrayBuffer();
  if (ext === "pptx") return readPptx(data, file.name);
  if (ext === "pdf") return readPdf(data, file.name);
  if (ext === "docx") return readDocx(data, file.name);
  return readXlsx(data, file.name);
}

export async function readDocument(
  file: { name: string; arrayBuffer(): Promise<ArrayBuffer> },
  deps: ReadDeps,
): Promise<ReadDocumentResult> {
  reporter(deps)("reading");
  const content = await extractContent(file);
  const plan = planChunks(content);
  if (plan.chunks.length === 0) {
    throw new DocumentReadError("There is no text in this file to read.");
  }
  if (plan.chunks.length > MAX_DOCUMENT_CHUNKS) {
    throw new DocumentReadError("This file is too long to read in one go. Split it into smaller files.");
  }
  return readChunks(plan.chunks, deps, {
    name: file.name,
    totalSlides: content.slides.length,
    emptySlides: plan.emptySlides,
    unit: content.unit ?? "slide",
  });
}
