/**
 * Reads everything the user ticked in one go (photos and/or documents (PowerPoint, PDF, Word, Excel)) and returns
 * one combined set of drafts. A file that cannot be read never stops the others: it is
 * reported in the notes and the rest carry on.
 */

import type { DocumentChunkResponse, IntakeDraftPayload } from "@/lib/initiative-intake-prompt";
import type { DocumentChunk } from "./chunking";
import { combineSources, type CombinedDraft, type SourceDocRef } from "./combine";
import {
  readDocument,
  type ReadDocumentResult,
  type ReadProgress,
} from "./readDocument";
import { DocumentReadError } from "./pptx";
import { stripDocumentExtension, type DocumentUnit } from "./fileTypes";
import { runChunks, type RunOptions } from "./runner";

export interface DeckFile {
  id: string;
  name: string;
  arrayBuffer(): Promise<ArrayBuffer>;
}

/** What happened to one deck, for the summary shown under the upload box. */
export interface DeckNote {
  docId: string;
  name: string;
  drafts: number;
  totalSlides: number;
  unit: DocumentUnit;
  skippedSlides: number[];
  unplaced: string[];
  failureSummary: string[];
  failedChunks: DocumentChunk[];
  stoppedReason: string | null;
}

export interface ReadSourcesResult {
  drafts: CombinedDraft[];
  decks: DeckNote[];
  /** Why the photos could not be read, when they could not. */
  imageError: string | null;
  /** Set when the whole read was stopped early (for example the sign-in expired). */
  stoppedReason: string | null;
}

export interface ReadSourcesDeps {
  callChunk: (chunk: DocumentChunk, signal: AbortSignal) => Promise<DocumentChunkResponse>;
  callImages: (paths: string[], signal: AbortSignal) => Promise<DocumentChunkResponse>;
  onProgress?: (progress: ReadProgress) => void;
  run?: RunOptions;
}

const photoLabel = (n: number) => `${n} photo${n === 1 ? "" : "s"}`;

/** Name for the tab that holds the drafts of one combined read. */
export function readSetLabel(deckNames: string[], imageCount: number): string {
  const parts = deckNames.map(stripDocumentExtension);
  if (imageCount > 0) parts.push(photoLabel(imageCount));
  return parts.join(" + ");
}

export async function readSources(
  input: { imagePaths: string[]; decks: DeckFile[] },
  deps: ReadSourcesDeps,
): Promise<ReadSourcesResult> {
  const steps = (input.imagePaths.length > 0 ? 1 : 0) + input.decks.length;
  let stepIndex = 0;
  const report = (stage: ReadProgress["stage"], within: number, message: string) =>
    deps.onProgress?.({
      stage,
      percent: Math.min(99, Math.round(((stepIndex + within / 100) / Math.max(1, steps)) * 100)),
      message,
    });

  let imageError: string | null = null;
  let imagePayloads: IntakeDraftPayload[] = [];
  let stoppedReason: string | null = null;

  if (input.imagePaths.length > 0) {
    report("analysing", 0, `Reading ${photoLabel(input.imagePaths.length)}…`);
    // The photos go as one request (they describe one sheet or one initiative together).
    const pseudo: DocumentChunk = { index: 0, total: 1, slideNumbers: [], text: "" };
    const run = await runChunks(
      [pseudo],
      (_chunk, signal) => deps.callImages(input.imagePaths, signal),
      {
        ...deps.run,
        onProgress: (p) => {
          const retry = p.retrying[0];
          report(
            "analysing",
            p.done >= 1 ? 100 : 0,
            retry
              ? `The photos did not go through. Trying again (attempt ${retry.attempt})…`
              : `Reading ${photoLabel(input.imagePaths.length)}…`,
          );
          deps.run?.onProgress?.(p);
        },
      },
    );
    imagePayloads = run.results[0]?.initiatives ?? [];
    if (run.failures.length > 0) imageError = run.failures[0].message;
    if (run.stoppedReason) stoppedReason = run.stoppedReason;
    stepIndex += 1;
  }

  const decks: DeckNote[] = [];
  const deckDrafts: { payload: IntakeDraftPayload; doc: SourceDocRef }[] = [];

  for (const deck of input.decks) {
    if (stoppedReason) {
      decks.push({
        docId: deck.id,
        name: deck.name,
        drafts: 0,
        totalSlides: 0,
        unit: "slide",
        skippedSlides: [],
        unplaced: [],
        failureSummary: [`Not read: ${stoppedReason}`],
        failedChunks: [],
        stoppedReason,
      });
      stepIndex += 1;
      continue;
    }
    let result: ReadDocumentResult | null = null;
    try {
      result = await readDocument(deck, {
        call: deps.callChunk,
        run: deps.run,
        onProgress: (p) =>
          report(
            p.stage === "done" ? "analysing" : p.stage,
            p.percent,
            steps > 1 ? `${deck.name}: ${p.message}` : p.message,
          ),
      });
    } catch (error) {
      // An unreadable file (not a real document, empty, too big) is reported; the others go on.
      const message =
        error instanceof DocumentReadError || error instanceof Error ? error.message : "Could not read this file.";
      decks.push({
        docId: deck.id,
        name: deck.name,
        drafts: 0,
        totalSlides: 0,
        unit: "slide",
        skippedSlides: [],
        unplaced: [],
        failureSummary: [message],
        failedChunks: [],
        stoppedReason: null,
      });
      stepIndex += 1;
      continue;
    }
    for (const payload of result.initiatives) {
      deckDrafts.push({
        payload,
        doc: { id: deck.id, name: deck.name, slides: payload.sourceSlides ?? [] },
      });
    }
    decks.push({
      docId: deck.id,
      name: deck.name,
      drafts: result.initiatives.length,
      totalSlides: result.totalSlides,
      unit: result.unit,
      skippedSlides: result.skippedSlides,
      unplaced: result.unplaced,
      failureSummary: result.failureSummary,
      failedChunks: result.failedChunks,
      stoppedReason: result.stoppedReason,
    });
    if (result.stoppedReason) stoppedReason = result.stoppedReason;
    stepIndex += 1;
  }

  deps.onProgress?.({ stage: "combining", percent: 99, message: "Combining the results…" });
  const drafts = combineSources(deckDrafts, imagePayloads);
  deps.onProgress?.({ stage: "done", percent: 100, message: "Finished." });
  return { drafts, decks, imageError, stoppedReason };
}
