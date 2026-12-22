import { createFileRoute } from "@tanstack/react-router";

async function handle(request: Request) {
  const { handlePresentation } = await import("@/lib/presentation-storage.server");
  return handlePresentation(request);
}

export const Route = createFileRoute("/api/presentations")({
  server: {
    handlers: {
      POST: ({ request }) => handle(request),
      PUT: ({ request }) => handle(request),
    },
  },
});
