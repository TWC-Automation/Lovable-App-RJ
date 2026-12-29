/**
 * One call that takes an uploaded file and returns drafts: read it, split it, send the
 * parts with automatic retries, merge the answers. The Builder only needs this function and
 * a progress callback.
 */

import type { DocumentChunkResponse, IntakeDraftPayload } from "@/lib/initiative-intake-prompt";
import { planChunks, slideLabel, splitChunk, type DocumentChunk } from "./chunking";
import { mergeChunkResults } from "./merge";
import { flagTitlesNotFromOneLine } from "./verify";
import { DocumentReadError, readPptx } from "./pptx";
import {
  overallPercent,
  progressMessage,
  runChunks,
  type ChunkFailure,
  type RunOptions,
  type RunProgress,
  type RunStage,
} from "./runner";

export const DOCUMENT_EXTENSIONS = ["pptx"] as const;
export const DOCUMENT_ACCEPT =
  ".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation";

export function isSupportedDocument(file: { name: string }): boolean {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return (DOCUMENT_EXTENSIONS as readonly string[]).includes(ext);
}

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
  meta: { name: string; totalSlides: number; emptySlides: number[] },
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

  const result: ReadDocumentResult = {
    name: meta.name,
    initiatives: flagTitlesNotFromOneLine(merged.initiatives, chunks),
    totalSlides: meta.totalSlides,
    skippedSlides,
    unplaced: merged.unplaced,
    failures: run.failures,
    failedChunks,
    failureSummary: run.failures.map(
      (f) => `Could not read ${slideLabel(f.slideNumbers)} (${f.message}).`,
    ),
    stoppedReason: run.stoppedReason,
  };
  report("done", all);
  return result;
}

export async function readDocument(
  file: { name: string; arrayBuffer(): Promise<ArrayBuffer> },
  deps: ReadDeps,
): Promise<ReadDocumentResult> {
  reporter(deps)("reading");
  if (!isSupportedDocument(file)) {
    throw new DocumentReadError("Only PowerPoint (.pptx) files can be read here.");
  }
  const deck = await readPptx(await file.arrayBuffer(), file.name);
  const plan = planChunks(deck);
  if (plan.chunks.length === 0) {
    throw new DocumentReadError("There is no text in this file to read.");
  }
  return readChunks(plan.chunks, deps, {
    name: file.name,
    totalSlides: deck.slides.length,
    emptySlides: plan.emptySlides,
  });
}
