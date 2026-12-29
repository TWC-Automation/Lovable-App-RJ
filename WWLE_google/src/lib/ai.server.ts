import process from "node:process";

// Gemini (Google AI API, API key) for the 4 AI routes (pillar summary, KPI title,
// initiative intake, KPI stylize).
//
// The key is read from Secret Manager (secret AR_LLM_KEY, shared with the other
// TWC apps), or from an AR_LLM_KEY env var for local runs.
//
// The routes still build OpenAI-style requests ({ messages: [...] }) and read
// OpenAI-style responses ({ choices[0].message.content }); this module
// translates both ways so the route logic stayed unchanged.
//
// Images are passed as `storage://<object path>` references and loaded from the
// app's folder in the Cloud Storage bucket server-side (never fetched from a URL).

export type AiTask = "summary" | "title" | "intake" | "image";

const DEFAULT_MODELS: Record<AiTask, string> = {
  summary: "gemini-3.8-flash",
  title: "gemini-3.8-flash",
  intake: "gemini-3.8-flash",
  image: "gemini-nano-banana-3",
};

// Used once, only when the primary model is rejected as unknown/unavailable
// (404 / unsupported model), so a retired or not-yet-enabled model name does not
// break the feature. Override with AI_MODEL_<TASK>_FALLBACK.
const FALLBACK_MODELS: Record<AiTask, string> = {
  summary: "gemini-3.5-flash-lite",
  title: "gemini-3.5-flash-lite",
  intake: "gemini-3.5-flash-lite",
  image: "gemini-nano-banana-2.1",
};

/** True when the error means "this model is not usable" (not a transient/rate error). */
function isModelUnavailable(e: unknown): boolean {
  const status =
    (e as { status?: number; code?: number })?.status ?? (e as { code?: number })?.code;
  if (status === 404) return true;
  const msg = String((e as { message?: string })?.message ?? e).toLowerCase();
  return status === 400 && /model|not supported|unsupported|not found/.test(msg);
}

async function withModelFallback<T>(
  primary: string,
  fallback: string | undefined,
  run: (model: string) => Promise<T>,
): Promise<T> {
  try {
    return await run(primary);
  } catch (e) {
    if (!fallback || fallback === primary || !isModelUnavailable(e)) throw e;
    console.warn(`[ai] model ${primary} unavailable, retrying with ${fallback}`);
    return await run(fallback);
  }
}

export interface AiConfig {
  model: (task: AiTask) => string;
  fallback: (task: AiTask) => string;
}

/** Always returns a config: credentials are resolved at call time. */
export function getAiConfig(): AiConfig {
  return {
    model: (task) => process.env[`AI_MODEL_${task.toUpperCase()}`] || DEFAULT_MODELS[task],
    fallback: (task) =>
      process.env[`AI_MODEL_${task.toUpperCase()}_FALLBACK`] || FALLBACK_MODELS[task],
  };
}

export const STORAGE_REF_PREFIX = "storage://";
export const storageRef = (objectPath: string) => `${STORAGE_REF_PREFIX}${objectPath}`;

type ContentPart =
  { type: "text"; text: string } | { type: "image_url"; image_url: { url: string } };

interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string | ContentPart[];
}

interface GeminiPart {
  text?: string;
  inlineData?: { mimeType: string; data: string };
}

let client: import("@google/genai").GoogleGenAI | undefined;
async function genai() {
  if (client) return client;
  const { GoogleGenAI } = await import("@google/genai");
  const { getSecret } = await import("@/integrations/firebase/secrets.server");
  client = new GoogleGenAI({ apiKey: await getSecret("AR_LLM_KEY") });
  return client;
}

function mimeFor(path: string): string {
  const ext = path.split(".").pop()?.toLowerCase();
  if (ext === "jpg" || ext === "jpeg") return "image/jpeg";
  if (ext === "webp") return "image/webp";
  return "image/png";
}

async function toPart(part: ContentPart): Promise<GeminiPart> {
  if (part.type === "text") return { text: part.text };
  const url = part.image_url.url;
  if (url.startsWith(STORAGE_REF_PREFIX)) {
    const objectPath = url.slice(STORAGE_REF_PREFIX.length);
    const { adminBucket, bucketPath } = await import("@/integrations/firebase/admin.server");
    const file = (await adminBucket()).file(bucketPath(objectPath));
    const [buf] = await file.download();
    const [meta] = await file.getMetadata().catch(() => [{ contentType: undefined }]);
    return {
      inlineData: {
        mimeType: (meta as { contentType?: string }).contentType || mimeFor(objectPath),
        data: buf.toString("base64"),
      },
    };
  }
  const m = /^data:([^;]+);base64,(.*)$/s.exec(url);
  if (m) return { inlineData: { mimeType: m[1], data: m[2] } };
  throw new Error("Unsupported image reference");
}

async function toGemini(messages: ChatMessage[]) {
  const system = messages
    .filter((m) => m.role === "system")
    .map((m) => (typeof m.content === "string" ? m.content : ""))
    .join("\n\n");
  const contents = await Promise.all(
    messages
      .filter((m) => m.role !== "system")
      .map(async (m) => ({
        role: m.role === "assistant" ? "model" : "user",
        parts:
          typeof m.content === "string"
            ? [{ text: m.content }]
            : await Promise.all(m.content.map(toPart)),
      })),
  );
  return { system: system || undefined, contents };
}

function errorStatus(e: unknown): number {
  const status =
    (e as { status?: number; code?: number })?.status ?? (e as { code?: number })?.code;
  if (status === 429 || status === 8) return 429; // RESOURCE_EXHAUSTED
  if (status === 404) return 404;
  if (isTimeout(e)) return 504;
  return 502;
}

/** True when a call was cut off by its time limit (the SDK aborts the request). */
function isTimeout(e: unknown): boolean {
  const name = (e as { name?: string })?.name ?? "";
  const msg = String((e as { message?: string })?.message ?? e).toLowerCase();
  return name === "AbortError" || /abort|timed out|timeout|deadline/.test(msg);
}

function errorResponse(scope: string, e: unknown): Response {
  console.error(`[ai:${scope}]`, e);
  const status = errorStatus(e);
  const message =
    status === 429 ? "rate limited" : status === 504 ? "AI request timed out" : "AI request failed";
  return new Response(message, { status });
}

/** Text generation. Resolves to an OpenAI-shaped JSON Response. */
export async function aiChat(
  ai: AiConfig,
  body: {
    model: string;
    messages: ChatMessage[];
    /** Per-attempt time limit; the request is cancelled and answered with 504 past it. */
    timeoutMs?: number;
    /** Ask for a JSON-only answer. */
    json?: boolean;
    /** Keep the model's reasoning short so simple extraction answers faster. */
    lowThinking?: boolean;
  },
): Promise<Response> {
  try {
    const { system, contents } = await toGemini(body.messages);
    const fallback = (["summary", "title", "intake"] as AiTask[])
      .map((t) => (ai.model(t) === body.model ? ai.fallback(t) : undefined))
      .find(Boolean);
    const res = await withModelFallback(body.model, fallback, async (model) => {
      const base = {
        ...(system ? { systemInstruction: system } : {}),
        ...(body.timeoutMs ? { httpOptions: { timeout: body.timeoutMs } } : {}),
        ...(body.json ? { responseMimeType: "application/json" } : {}),
      };
      const client = await genai();
      if (!body.lowThinking) return client.models.generateContent({ model, contents, config: base });
      const { ThinkingLevel } = await import("@google/genai");
      try {
        return await client.models.generateContent({
          model,
          contents,
          config: { ...base, thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } },
        });
      } catch (e) {
        // A model that does not accept the thinking setting still answers without it.
        const status = (e as { status?: number })?.status;
        if (status === 400 && /thinking/i.test(String((e as Error)?.message ?? e))) {
          console.warn(`[ai] ${model} rejected the thinking setting, retrying without it`);
          return client.models.generateContent({ model, contents, config: base });
        }
        throw e;
      }
    });
    const text = res.text ?? "";
    return Response.json({ choices: [{ message: { content: text } }] });
  } catch (e) {
    return errorResponse(body.model, e);
  }
}

/**
 * Image edit for the KPI stylize route. Resolves to the SSE stream that
 * src/lib/streamImage.ts parses (`image_generation.completed` + `b64_json`).
 */
export async function aiImageStream(ai: AiConfig, content: ContentPart[]): Promise<Response> {
  const model = ai.model("image");
  let b64 = "";
  try {
    const { contents } = await toGemini([{ role: "user", content }]);
    const res = await withModelFallback(model, ai.fallback("image"), async (m) =>
      (await genai()).models.generateContent({
        model: m,
        contents,
        config: { responseModalities: ["TEXT", "IMAGE"] },
      }),
    );
    const parts = (res.candidates?.[0]?.content?.parts ?? []) as GeminiPart[];
    b64 = parts.find((p) => p.inlineData?.data)?.inlineData?.data ?? "";
  } catch (e) {
    return errorResponse(model, e);
  }

  const event = b64
    ? `event: image_generation.completed\ndata: ${JSON.stringify({
        type: "image_generation.completed",
        b64_json: b64,
        created_at: Math.floor(Date.now() / 1000),
      })}\n\n`
    : `event: error\ndata: ${JSON.stringify({
        type: "error",
        error: { message: "The AI model returned no image." },
      })}\n\n`;

  return new Response(new TextEncoder().encode(event), {
    status: 200,
    headers: { "Content-Type": "text/event-stream" },
  });
}
