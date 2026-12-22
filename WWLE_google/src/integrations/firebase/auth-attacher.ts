import { createMiddleware } from "@tanstack/react-start";
import { idToken } from "./client";

// Registered as a global functionMiddleware in src/start.ts so every server
// function call from the browser carries the Firebase ID token.
export const attachFirebaseAuth = createMiddleware({ type: "function" }).client(
  async ({ next }) => {
    const token = typeof window !== "undefined" ? await idToken() : null;
    return next({
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  },
);
