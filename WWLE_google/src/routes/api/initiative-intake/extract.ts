import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { INTAKE_PROMPT, parseIntakeResponse } from "@/lib/initiative-intake-prompt";

const bodySchema = z.object({
  /** Storage paths inside the private initiative-intake bucket. */
  imagePaths: z.array(z.string().trim().min(1).max(2048)).min(1).max(6),
  /** Optional follow-up instruction, e.g. "re-read the Methods column". */
  hint: z.string().trim().max(500).optional(),
});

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
        const previous = lastCall.get(userId) ?? 0;
        if (now - previous < MIN_INTERVAL_MS) {
          return new Response("Too many requests", { status: 429 });
        }
        lastCall.set(userId, now);

        let parsedBody: z.infer<typeof bodySchema>;
        try {
          parsedBody = bodySchema.parse(await request.json());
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
