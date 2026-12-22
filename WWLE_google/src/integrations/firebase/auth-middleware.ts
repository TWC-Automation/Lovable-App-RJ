// Server function auth: verifies the Firebase ID token sent by auth-attacher.ts,
// then requires the user to be an app member (has a row in user_roles).
// This replaces the Supabase RLS membership check; admin-only functions still
// call their own admin check on top.
import { createMiddleware } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";

export const requireAuth = createMiddleware({ type: "function" }).server(async ({ next }) => {
  const { verifyRequestAuth } = await import("./auth.server");
  const user = await verifyRequestAuth(getRequest());
  const { adminDb } = await import("./admin.server");
  return next({
    context: {
      db: adminDb(),
      userId: user.userId,
      isAdmin: user.isAdmin,
      claims: { sub: user.userId, email: user.email ?? undefined } as {
        sub: string;
        email?: string;
      },
    },
  });
});

/** Throws unless the caller is a Site Admin. */
export function assertAdminContext(context: { isAdmin: boolean }) {
  if (!context.isAdmin) throw new Error("Forbidden: admin role required.");
}
