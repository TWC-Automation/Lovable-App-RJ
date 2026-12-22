import { createFileRoute } from "@tanstack/react-router";

// File proxy for the two image folders. The app has no per-user Firebase accounts
// any more, so the browser cannot talk to Cloud Storage directly: it goes through
// here, authenticated with the session token (header, or ?t= for <img> tags).
//
//   GET/HEAD /api/files/<folder>/<path>   any signed-in user
//   PUT      /api/files/<folder>/<path>   kpi-images: any user; initiative-intake: admin
//   DELETE   /api/files/<folder>/<path>   kpi-images: any user; initiative-intake: admin
//
// Everything is stored under the app's own `wwle/` prefix in the shared bucket.
const FOLDERS = new Set(["kpi-images", "initiative-intake"]);
const ADMIN_WRITE_FOLDERS = new Set(["initiative-intake"]);
const ALLOWED_TYPES = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);
const MAX_BYTES = 25 * 1024 * 1024;

function parse(splat: string | undefined): { folder: string; path: string } | null {
  let decoded: string;
  try {
    decoded = decodeURIComponent(splat ?? "");
  } catch {
    return null;
  }
  const parts = decoded.split("/");
  const folder = parts.shift() ?? "";
  if (!FOLDERS.has(folder) || parts.length === 0) return null;
  if (parts.some((p) => p === "" || p === "." || p === ".." || p.includes("\\"))) return null;
  return { folder, path: parts.join("/") };
}

const text = (body: string, status: number) =>
  new Response(body, { status, headers: { "Cache-Control": "no-store" } });

async function handle(request: Request, splat: string | undefined): Promise<Response> {
  const { verifyRequestAuth } = await import("@/integrations/firebase/auth.server");
  let isAdmin: boolean;
  try {
    ({ isAdmin } = await verifyRequestAuth(request));
  } catch {
    return text("Unauthorized", 401);
  }

  const target = parse(splat);
  if (!target) return text("Bad path", 400);

  const { adminBucket, bucketPath } = await import("@/integrations/firebase/admin.server");
  const { objectPath } = await import("@/lib/storagePaths");
  const file = (await adminBucket()).file(bucketPath(objectPath(target.folder, target.path)));
  const method = request.method.toUpperCase();

  try {
    if (method === "GET" || method === "HEAD") {
      const [meta] = await file.getMetadata();
      const headers = {
        "Content-Type": (meta.contentType as string) || "application/octet-stream",
        "Cache-Control": "private, max-age=3600",
      };
      if (method === "HEAD") return new Response(null, { status: 200, headers });
      const [buf] = await file.download();
      return new Response(new Uint8Array(buf), { status: 200, headers });
    }

    if (ADMIN_WRITE_FOLDERS.has(target.folder) && !isAdmin) return text("Forbidden", 403);

    if (method === "PUT") {
      const type = (request.headers.get("content-type") ?? "").split(";")[0].trim();
      if (!ALLOWED_TYPES.has(type)) return text("Unsupported file type", 415);
      const body = Buffer.from(await request.arrayBuffer());
      if (body.length === 0 || body.length > MAX_BYTES) return text("Invalid file size", 413);
      await file.save(body, { contentType: type, resumable: false });
      return text("ok", 200);
    }

    if (method === "DELETE") {
      await file.delete({ ignoreNotFound: true });
      return text("ok", 200);
    }
    return text("Method not allowed", 405);
  } catch (e) {
    if ((e as { code?: number })?.code === 404) return text("Not found", 404);
    console.error("[files]", method, target.folder, e);
    return text("Storage error", 500);
  }
}

export const Route = createFileRoute("/api/files/$")({
  server: {
    handlers: {
      GET: ({ request, params }) => handle(request, params._splat),
      HEAD: ({ request, params }) => handle(request, params._splat),
      PUT: ({ request, params }) => handle(request, params._splat),
      DELETE: ({ request, params }) => handle(request, params._splat),
    },
  },
});
