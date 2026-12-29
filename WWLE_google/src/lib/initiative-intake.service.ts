/**
 * Service layer for the Initiative Builder: components call these helpers
 * instead of talking to the extraction endpoint directly.
 */

import { idToken } from "@/integrations/firebase/client";
import {
  documentChunkResponseSchema,
  intakeResponseSchema,
  type DocumentChunkResponse,
  type IntakeResponse,
} from "@/lib/initiative-intake-prompt";
import type { DocumentChunk } from "@/lib/documentIntake/chunking";
import { ChunkError } from "@/lib/documentIntake/runner";

const EXTRACT_URL = "/api/initiative-intake/extract";

export async function extractInitiativesFromImages(imagePaths: string[]): Promise<IntakeResponse> {
  const token = await idToken();
  if (!token) throw new Error("Your session expired. Sign in again.");

  const response = await fetch(EXTRACT_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ imagePaths }),
  });
  if (!response.ok) {
    throw new Error((await response.text()) || "Could not read these images.");
  }
  const parsed = intakeResponseSchema.safeParse(await response.json());
  if (!parsed.success) throw new Error("The AI response could not be read. Try again.");
  return parsed.data;
}

/** Sends one part of a document to the server; the error says whether trying again can help. */
export async function extractDocumentChunk(
  chunk: DocumentChunk,
  signal?: AbortSignal,
): Promise<DocumentChunkResponse> {
  const token = await idToken();
  if (!token) throw new ChunkError("Your session expired. Sign in again.", { fatal: true, retryable: false });

  let response: Response;
  try {
    response = await fetch(EXTRACT_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        documentText: chunk.text,
        part: { index: chunk.index, total: chunk.total },
      }),
      signal,
    });
  } catch {
    throw new ChunkError("The connection dropped.", { retryable: true });
  }

  if (!response.ok) {
    const text = (await response.text().catch(() => "")).slice(0, 200);
    if (response.status === 401 || response.status === 403) {
      throw new ChunkError(
        response.status === 401 ? "Your session expired. Sign in again." : "Administrator access is required.",
        { status: response.status, fatal: true, retryable: false },
      );
    }
    const retryable = response.status === 408 || response.status === 429 || response.status >= 500;
    throw new ChunkError(text || `The server answered ${response.status}.`, {
      status: response.status,
      retryable,
    });
  }

  let json: unknown;
  try {
    json = await response.json();
  } catch {
    throw new ChunkError("The answer was cut off.", { retryable: true });
  }
  const parsed = documentChunkResponseSchema.safeParse(json);
  if (!parsed.success) throw new ChunkError("The answer could not be read.", { retryable: true });
  return parsed.data;
}
