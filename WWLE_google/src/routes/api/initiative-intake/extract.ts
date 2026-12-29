import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import {
  DOCUMENT_IMAGE_NOTE,
  DOCUMENT_PROMPT,
  INTAKE_PROMPT,
  parseDocumentChunkResponse,
  parseIntakeResponse,
} from "@/lib/initiative-intake-prompt";

const bodySchema = z.object({
  /** Storage paths inside the private initiative-intake bucket. */
  imagePaths: z.array(z.string().trim().min(1).max(2048)).min(1).max(6),
  /** Optional follow-up instruction, e.g. "re-read the Methods column". */
  hint: z.string().trim().max(500).optional(),
});

/** One part of a document (PowerPoint text read in the browser). */
const documentBodySchema = z.object({
  documentText: z.string().min(1).max(40_000),
  /** Where this part sits in the file, for the log only. */
  part: z.object({ index: z.number().int().min(0), total: z.number().int().min(1) }).optional(),
  /** Pictures of the pages in this part (scans, or pages with pictures): JPEG/PNG/WebP data URLs. */
  images: z
    .array(z.string().regex(/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/).max(4_500_000))
    .max(2)
    .optional(),
});

/**
 * Firebase Hosting cuts a request off at 60 s, so the AI call must give up shortly before
 * that and answer with a clean 504 the browser can act on. A few seconds are kept for
 * reading and checking the answer and sending it back.
 */
const DOCUMENT_AI_TIMEOUT_MS = 52_000;

/** Document parts are sent a few at a time, so they get a per-minute allowance instead. */
const documentCalls = new Map<string, number[]>();
const DOCUMENT_CALLS_PER_MINUTE = 40;

function allowDocumentCall(userId: string, now: number): boolean {
  const recent = (documentCalls.get(userId) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= DOCUMENT_CALLS_PER_MINUTE) {
    documentCalls.set(userId, recent);
    return false;
  }
  recent.push(now);
  documentCalls.set(userId, recent);
  return true;
}

const BUCKET = "initiative-intake";
const PATH_RE = /^[A-Za-z0-9._/-]+\.(png|jpg|jpeg|webp)$/;

/** Per-user in-process throttle: these AI calls are metered. */
const lastCall = new Map<string, number>();
const MIN_INTERVAL_MS = 4_000;

function toStoragePath(input: string): string | null {
  let candidate = input;
  if (input.startsWith("http")) {
    const marker = `/object/public/${BUCKET}/`;
    const signedMarker = `/object/sign/${BUCKET}/`;
    const idx = input.indexOf(marker);
    const sidx = input.indexOf(signedMarker);
    if (idx !== -1) candidate = input.slice(idx + marker.length);
    else if (sidx !== -1) candidate = input.slice(sidx + signedMarker.length).split("?")[0];
    else return null;
  }
  candidate = decodeURIComponent(candidate);
  if (candidate.includes("..") || candidate.startsWith("/")) return null;
  return PATH_RE.test(candidate) ? candidate : null;
}

export const Route = createFileRoute("/api/initiative-intake/extract")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { getAiConfig, aiChat } = await import("@/lib/ai.server");
        const ai = getAiConfig();

        // Authenticate the caller (Firebase ID token + app membership).
        const { verifyRequestAuth } = await import("@/integrations/firebase/auth.server");
        let userId: string;
        let isAdmin = false;
        try {
          ({ userId, isAdmin } = await verifyRequestAuth(request));
        } catch {
          return new Response("Unauthorized", { status: 401 });
        }

        // Admin-only: this page creates next year's initiatives.
        if (!isAdmin) return new Response("Forbidden", { status: 403 });

        const now = Date.now();

        let rawBody: unknown;
        try {
          rawBody = await request.json();
        } catch {
          return new Response("Invalid request body", { status: 400 });
        }

        if (rawBody && typeof rawBody === "object" && "documentText" in rawBody) {
          const doc = documentBodySchema.safeParse(rawBody);
          if (!doc.success) return new Response("Invalid request body", { status: 400 });
          if (!allowDocumentCall(userId, now)) return new Response("Too many requests", { status: 429 });
          return extractFromDocumentText(ai!, aiChat, doc.data);
        }

        const previous = lastCall.get(userId) ?? 0;
        if (now - previous < MIN_INTERVAL_MS) {
          return new Response("Too many requests", { status: 429 });
        }
        lastCall.set(userId, now);

        let parsedBody: z.infer<typeof bodySchema>;
        try {
          parsedBody = bodySchema.parse(rawBody);
        } catch {
          return new Response("Invalid request body", { status: 400 });
        }

        // SSRF guard: only files inside our own private bucket may be sent upstream.
        const paths: string[] = [];
        for (const raw of parsedBody.imagePaths) {
          const path = toStoragePath(raw);
          if (!path) return new Response("Invalid image reference", { status: 400 });
          paths.push(path);
        }

        const { adminBucket, bucketPath } = await import("@/integrations/firebase/admin.server");
        const { objectPath } = await import("@/lib/storagePaths");
        const { storageRef } = await import("@/lib/ai.server");
        const signedUrls: string[] = [];
        for (const path of paths) {
          const objPath = objectPath(BUCKET, path);
          const [exists] = await (await adminBucket()).file(bucketPath(objPath)).exists();
          if (!exists) {
            console.error("[initiative-intake/extract] image not found", objPath);
            return new Response("Image not found", { status: 404 });
          }
          signedUrls.push(storageRef(objPath));
        }

        const promptText = parsedBody.hint
          ? `${INTAKE_PROMPT}\n\nAdditional instruction from the reviewer: ${parsedBody.hint}`
          : INTAKE_PROMPT;

        const upstream = await aiChat(ai!, {
          model: ai!.model("intake"),
          // Give up shortly before Hosting's 60 s cut-off so the browser gets a clean 504.
          timeoutMs: DOCUMENT_AI_TIMEOUT_MS,
          messages: [
            {
              role: "user",
              content: [
                { type: "text", text: promptText },
                ...signedUrls.map((url) => ({
                  type: "image_url" as const,
                  image_url: { url },
                })),
              ],
            },
          ],
        });

        if (!upstream.ok) {
          const text = await upstream.text().catch(() => "");
          console.error(
            "[initiative-intake/extract] upstream error",
            upstream.status,
            text.slice(0, 500),
          );
          const message =
            upstream.status === 429
              ? "AI service is rate limited. Try again shortly."
              : upstream.status === 402
                ? "AI credits exhausted."
                : "Could not read these images. Try a clearer photo.";
          return new Response(message, { status: upstream.status });
        }

        const payload = (await upstream.json()) as {
          choices?: { message?: { content?: string } }[];
        };
        const content = payload.choices?.[0]?.message?.content ?? "";
        const result = parseIntakeResponse(content);
        if (!result) {
          console.error(
            "[initiative-intake/extract] unparseable model output",
            content.slice(0, 500),
          );
          return new Response("The AI response could not be read. Try again.", { status: 502 });
        }

        return Response.json(result);
      },
    },
  },
});

async function extractFromDocumentText(
  ai: ReturnType<typeof import("@/lib/ai.server").getAiConfig>,
  aiChat: typeof import("@/lib/ai.server").aiChat,
  body: z.infer<typeof documentBodySchema>,
): Promise<Response> {
  const started = Date.now();
  const upstream = await aiChat(ai, {
    model: ai.model("intake"),
    timeoutMs: DOCUMENT_AI_TIMEOUT_MS,
    json: true,
    lowThinking: true,
    messages: [
      {
        role: "user",
        content: [
          {
            type: "text",
            text: `${DOCUMENT_PROMPT}${body.images?.length ? `\n\n${DOCUMENT_IMAGE_NOTE}` : ""}\n\n--- DECK TEXT ---\n${body.documentText}`,
          },
          ...(body.images ?? []).map((url) => ({ type: "image_url" as const, image_url: { url } })),
        ],
      },
    ],
  });

  if (!upstream.ok) {
    const text = await upstream.text().catch(() => "");
    console.error("[initiative-intake/extract] document upstream error", upstream.status, text.slice(0, 300));
    const message =
      upstream.status === 429
        ? "AI service is rate limited. Try again shortly."
        : upstream.status === 504
          ? "The AI took too long on this part."
          : "Could not read this part of the file.";
    return new Response(message, { status: upstream.status });
  }

  const payload = (await upstream.json()) as { choices?: { message?: { content?: string } }[] };
  const content = payload.choices?.[0]?.message?.content ?? "";
  const result = parseDocumentChunkResponse(content);
  if (!result) {
    console.error("[initiative-intake/extract] unparseable document output", content.slice(0, 300));
    return new Response("The AI response could not be read.", { status: 502 });
  }
  console.info(
    `[initiative-intake/extract] document part ${body.part ? `${body.part.index + 1}/${body.part.total}` : "?"} ok in ${Date.now() - started} ms`,
  );
  return Response.json(result);
}
