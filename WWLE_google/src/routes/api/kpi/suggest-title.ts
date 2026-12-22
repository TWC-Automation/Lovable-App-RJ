import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { KPI_TITLE_PROMPT, normalizeSuggestedTitle } from "@/lib/kpi-title-prompt";

const bodySchema = z.object({
  /** Storage path inside the private kpi-images bucket, or a legacy public URL to it. */
  imageUrl: z.string().trim().min(1).max(2048),
});

const BUCKET = "kpi-images";
const PATH_RE = /^[A-Za-z0-9._/-]+\.(png|jpg|jpeg|webp)$/;

/** Simple per-user in-process throttle: AI calls are metered. */
const lastCall = new Map<string, number>();
const MIN_INTERVAL_MS = 3_000;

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

/** Extracts the title from the model's text output, tolerating fenced or prose-wrapped JSON. */
function parseTitle(content: string): string | null {
  const match = content.match(/\{[\s\S]*\}/);
  if (match) {
    try {
      const parsed: unknown = JSON.parse(match[0]);
      if (parsed && typeof parsed === "object" && "title" in parsed) {
        return normalizeSuggestedTitle((parsed as { title: unknown }).title);
      }
    } catch {
      // fall through to the raw-text path below
    }
  }
  return normalizeSuggestedTitle(content);
}

export const Route = createFileRoute("/api/kpi/suggest-title")({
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
        void isAdmin;

        const now = Date.now();
        const previous = lastCall.get(userId) ?? 0;
        if (now - previous < MIN_INTERVAL_MS) {
          return new Response("Too many requests", { status: 429 });
        }
        lastCall.set(userId, now);

        let parsed: z.infer<typeof bodySchema>;
        try {
          parsed = bodySchema.parse(await request.json());
        } catch {
          return new Response("Invalid request body", { status: 400 });
        }

        // SSRF guard: only files inside our own private bucket may be sent upstream.
        const path = toStoragePath(parsed.imageUrl);
        if (!path) return new Response("Invalid image reference", { status: 400 });

        const { adminBucket, bucketPath } = await import("@/integrations/firebase/admin.server");
        const { objectPath } = await import("@/lib/storagePaths");
        const { storageRef } = await import("@/lib/ai.server");
        const objPath = objectPath(BUCKET, path);
        const [exists] = await (await adminBucket()).file(bucketPath(objPath)).exists();
        if (!exists) {
          console.error("[kpi/suggest-title] image not found", objPath);
          return new Response("Image not found", { status: 404 });
        }
        const signed = { signedUrl: storageRef(objPath) };

        const upstream = await aiChat(ai!, {
          model: ai!.model("title"),
          messages: [
            {
              role: "user",
              content: [
                { type: "text", text: KPI_TITLE_PROMPT },
                { type: "image_url", image_url: { url: signed.signedUrl } },
              ],
            },
          ],
        });

        if (!upstream.ok) {
          const text = await upstream.text().catch(() => "");
          console.error("[kpi/suggest-title] upstream error", upstream.status, text.slice(0, 500));
          const message =
            upstream.status === 429
              ? "AI service is rate limited. Try again shortly."
              : upstream.status === 402
                ? "AI credits exhausted."
                : "Could not read a title from this chart.";
          return new Response(message, { status: upstream.status });
        }

        const payload = (await upstream.json()) as {
          choices?: { message?: { content?: string } }[];
        };
        const content = payload.choices?.[0]?.message?.content ?? "";
        const title = parseTitle(content);

        return Response.json({ title });
      },
    },
  },
});
