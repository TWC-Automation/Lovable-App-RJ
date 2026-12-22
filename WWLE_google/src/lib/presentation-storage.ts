import { idToken } from "@/integrations/firebase/client";
import type { PresentationInputs } from "./presentation-inputs";

async function requestPresentation(body: BodyInit, method: "POST" | "PUT") {
  const token = await idToken();
  if (!token) throw new Error("Your session expired — sign in again.");
  const response = await fetch("/api/presentations", {
    method,
    body,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(method === "POST" ? { "Content-Type": "application/json" } : {}),
    },
  });
  if (method === "POST" && response.status === 404) return null;
  if (!response.ok) throw new Error((await response.text()) || "Presentation storage failed.");
  return response.blob();
}

export function findSavedPresentation(inputs: PresentationInputs) {
  return requestPresentation(JSON.stringify(inputs), "POST");
}

export async function savePresentation(inputs: PresentationInputs, rendered: unknown, pdf: Blob) {
  const form = new FormData();
  form.set("inputs", JSON.stringify(inputs));
  form.set("rendered", JSON.stringify(rendered));
  form.set("pdf", pdf, "presentation.pdf");
  const saved = await requestPresentation(form, "PUT");
  if (!saved) throw new Error("Presentation was not saved.");
  return saved;
}
