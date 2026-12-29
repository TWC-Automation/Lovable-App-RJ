/**
 * Runs the chunk requests for one document: a few at a time, each with its own time limit
 * and automatic retries, so one slow or failed request never loses the rest.
 *
 * Pure orchestration (no network code of its own) so it can be tested with fake calls.
 */

import type { DocumentChunkResponse } from "@/lib/initiative-intake-prompt";
import type { DocumentChunk } from "./chunking";

/** Thrown by the request function to say whether another attempt can help. */
export class ChunkError extends Error {
  readonly status?: number;
  readonly retryable: boolean;
  /** Stops the whole run (for example the sign-in expired). */
  readonly fatal: boolean;
  /** The request ran out of time: a smaller piece is more likely to finish. */
  readonly timedOut: boolean;
  constructor(
    message: string,
    opts: { status?: number; retryable?: boolean; fatal?: boolean; timedOut?: boolean } = {},
  ) {
    super(message);
    this.name = "ChunkError";
    this.status = opts.status;
    this.retryable = opts.retryable ?? true;
    this.fatal = opts.fatal ?? false;
    this.timedOut = opts.timedOut ?? opts.status === 504;
  }
}

export interface ChunkFailure {
  index: number;
  slideNumbers: number[];
  message: string;
  attempts: number;
  /** The exact piece that failed, so it can be sent again on its own. */
  chunk: DocumentChunk;
}

export interface RunProgress {
  total: number;
  /** Chunks finished for good: read successfully or given up on. */
  done: number;
  succeeded: number;
  failed: number;
  /** Chunks currently being requested. */
  active: { index: number; attempt: number }[];
  /** Chunks waiting before their next attempt. */
  retrying: { index: number; attempt: number; delayMs: number }[];
  /** Chunks that ran out of time and are being sent again in smaller pieces. */
  splitting: number[];
}

export interface RunOptions {
  concurrency?: number;
  /** Attempts per chunk, including the first. */
  maxAttempts?: number;
  /** Time limit for one attempt. */
  attemptTimeoutMs?: number;
  /** Waits before attempt 2, 3, …; the last value repeats. */
  retryDelaysMs?: number[];
  /** Cuts a part that timed out into two smaller parts; null when it is too small to cut. */
  split?: (chunk: DocumentChunk) => [DocumentChunk, DocumentChunk] | null;
  sleep?: (ms: number) => Promise<void>;
  random?: () => number;
  signal?: AbortSignal;
  onProgress?: (progress: RunProgress) => void;
}

export interface RunResult {
  /** One entry per chunk, in order; null where the chunk failed. */
  results: (DocumentChunkResponse | null)[];
  failures: ChunkFailure[];
  /** Set when the run was stopped early; the chunks not tried are listed as failures. */
  stoppedReason: string | null;
}

export const DEFAULT_RUN_OPTIONS = {
  concurrency: 2,
  maxAttempts: 4,
  attemptTimeoutMs: 58_000,
  retryDelaysMs: [2_000, 5_000, 10_000],
} as const;

const realSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function withTimeout<T>(run: (signal: AbortSignal) => Promise<T>, ms: number): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new ChunkError("The request took too long.", { retryable: true, timedOut: true }));
    }, ms);
  });
  return Promise.race([run(controller.signal), timeout]).finally(() => clearTimeout(timer));
}

function describe(error: unknown): string {
  return error instanceof Error && error.message ? error.message : "The request failed.";
}

interface Outcome {
  result: DocumentChunkResponse | null;
  failures: ChunkFailure[];
}

/** Joins the answers for two halves of one part, keeping their order. */
function combineOutcomes(a: Outcome, b: Outcome): Outcome {
  const parts = [a.result, b.result].filter((r): r is DocumentChunkResponse => r !== null);
  const result: DocumentChunkResponse | null =
    parts.length === 0
      ? null
      : {
          initiatives: parts.flatMap((p) => p.initiatives),
          skippedSlides: [...new Set(parts.flatMap((p) => p.skippedSlides))],
          unplaced: [...new Set(parts.flatMap((p) => p.unplaced))],
        };
  return { result, failures: [...a.failures, ...b.failures] };
}

export async function runChunks(
  chunks: DocumentChunk[],
  call: (chunk: DocumentChunk, signal: AbortSignal) => Promise<DocumentChunkResponse>,
  options: RunOptions = {},
): Promise<RunResult> {
  const concurrency = Math.max(1, options.concurrency ?? DEFAULT_RUN_OPTIONS.concurrency);
  const maxAttempts = Math.max(1, options.maxAttempts ?? DEFAULT_RUN_OPTIONS.maxAttempts);
  const timeoutMs = options.attemptTimeoutMs ?? DEFAULT_RUN_OPTIONS.attemptTimeoutMs;
  const delays = options.retryDelaysMs ?? [...DEFAULT_RUN_OPTIONS.retryDelaysMs];
  const sleep = options.sleep ?? realSleep;
  const random = options.random ?? Math.random;

  // Everything below is keyed by position in `chunks`, so a part that is sent again on its
  // own (with its original index) cannot collide with another.
  const results: (DocumentChunkResponse | null)[] = chunks.map(() => null);
  const failures: ChunkFailure[] = [];
  const active = new Map<number, number>();
  const retrying = new Map<number, { attempt: number; delayMs: number }>();
  const splitting = new Set<number>();
  let finished = 0;
  let succeeded = 0;
  let stoppedReason: string | null = null;
  let cursor = 0;

  const emit = () =>
    options.onProgress?.({
      total: chunks.length,
      done: finished,
      succeeded,
      failed: finished - succeeded,
      active: [...active].map(([index, attempt]) => ({ index, attempt })),
      retrying: [...retrying].map(([index, r]) => ({ index, ...r })),
      splitting: [...splitting],
    });

  const failure = (chunk: DocumentChunk, message: string, attempts: number): ChunkFailure => ({
    index: chunk.index,
    slideNumbers: chunk.slideNumbers,
    message,
    attempts,
    chunk,
  });

  const delayFor = (attempt: number, error: unknown): number => {
    const base = delays[Math.min(attempt - 1, delays.length - 1)] ?? 0;
    const slower = error instanceof ChunkError && error.status === 429 ? base * 2 : base;
    return Math.round(slower * (0.8 + random() * 0.4));
  };

  /** One part, with retries; a part that times out is cut in two and each half is sent. */
  async function process(chunk: DocumentChunk, position: number): Promise<Outcome> {
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      if (stoppedReason) return { result: null, failures: [failure(chunk, stoppedReason, attempt - 1)] };
      active.set(position, attempt);
      emit();
      try {
        const result = await withTimeout((signal) => call(chunk, signal), timeoutMs);
        active.delete(position);
        return { result, failures: [] };
      } catch (error) {
        active.delete(position);
        const message = describe(error);
        if (error instanceof ChunkError && error.fatal) {
          stoppedReason = message;
          return { result: null, failures: [failure(chunk, message, attempt)] };
        }

        if (error instanceof ChunkError && error.timedOut && options.split) {
          const halves = options.split(chunk);
          if (halves) {
            splitting.add(position);
            emit();
            const first = await process(halves[0], position);
            const second = await process(halves[1], position);
            splitting.delete(position);
            return combineOutcomes(first, second);
          }
        }

        const retryable = error instanceof ChunkError ? error.retryable : true;
        if (!retryable || attempt === maxAttempts) {
          return { result: null, failures: [failure(chunk, message, attempt)] };
        }
        const delayMs = delayFor(attempt, error);
        retrying.set(position, { attempt: attempt + 1, delayMs });
        emit();
        await sleep(delayMs);
        retrying.delete(position);
      }
    }
    return { result: null, failures: [failure(chunk, "The request failed.", maxAttempts)] };
  }

  async function worker(): Promise<void> {
    while (cursor < chunks.length) {
      if (options.signal?.aborted) stoppedReason ??= "Cancelled.";
      const position = cursor;
      const chunk = chunks[position];
      cursor += 1;
      const outcome: Outcome = stoppedReason
        ? { result: null, failures: [failure(chunk, stoppedReason, 0)] }
        : await process(chunk, position);
      results[position] = outcome.result;
      failures.push(...outcome.failures);
      finished += 1;
      if (outcome.failures.length === 0) succeeded += 1;
      emit();
    }
  }

  emit();
  await Promise.all(Array.from({ length: Math.min(concurrency, chunks.length) }, () => worker()));
  emit();

  return {
    results,
    failures: failures.sort((x, y) => x.index - y.index || x.slideNumbers[0] - y.slideNumbers[0]),
    stoppedReason,
  };
}

export type RunStage = "reading" | "analysing" | "combining" | "done";

/**
 * Overall progress, 0–100. Reading the file is the first 5%, combining the last 5%; the
 * analysis in between advances only as chunks actually finish, so it never runs ahead and
 * never moves backwards while a chunk is being retried.
 */
export function overallPercent(stage: RunStage, progress: Pick<RunProgress, "total" | "done">): number {
  if (stage === "done") return 100;
  if (stage === "reading") return 2;
  const share = progress.total > 0 ? Math.min(1, progress.done / progress.total) : 1;
  if (stage === "combining") return 95;
  return Math.min(94, Math.round(5 + share * 90));
}

/** Plain-language line for the progress bar. */
export function progressMessage(stage: RunStage, progress: RunProgress): string {
  if (stage === "reading") return "Reading the file…";
  if (stage === "combining") return "Combining the results…";
  if (stage === "done") return "Finished.";
  if (progress.splitting.length > 0) {
    return `Part ${progress.splitting[0] + 1} of ${progress.total} was slow. Splitting it into smaller pieces…`;
  }
  const retry = progress.retrying[0];
  if (retry) {
    return `Part ${retry.index + 1} of ${progress.total} did not go through. Trying again (attempt ${retry.attempt})…`;
  }
  if (progress.active.some((a) => a.attempt > 1)) {
    return `Analysing: ${progress.done} of ${progress.total} parts finished (retrying one part)…`;
  }
  return `Analysing: ${progress.done} of ${progress.total} parts finished…`;
}
