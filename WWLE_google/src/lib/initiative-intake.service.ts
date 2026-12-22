/**
 * Service layer for the Initiative Builder: components call these helpers
 * instead of talking to the extraction endpoint directly.
 */

import { idToken } from "@/integrations/firebase/client";
import { intakeResponseSchema, type IntakeResponse } from "@/lib/initiative-intake-prompt";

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
