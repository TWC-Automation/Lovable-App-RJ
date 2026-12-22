import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";

// Sign-in (Microsoft SSO below) is the one server function that does NOT require a session.

/** Mints the app session for an authenticated identity and records the role row. */
async function startSession(name: string, role: "admin" | "member") {
  const { createSessionToken } = await import("@/integrations/firebase/session.server");
  const session = await createSessionToken(name, role);

  // Legacy admin checks in the data layer read the user_roles table. The id embeds
  // the role, so a member identity can never match an admin row.
  const { adminDb } = await import("@/integrations/firebase/admin.server");
  const { error } = await adminDb()
    .from("user_roles")
    .upsert(
      { user_id: session.sub, role: role === "admin" ? "admin" : "user" },
      { onConflict: "user_id,role" },
    );
  if (error) throw new Error("Could not start your session. Try again.");

  return {
    token: session.token,
    exp: session.exp,
    user: { uid: session.sub, email: session.name, role },
  };
}

// Microsoft SSO. The browser signs in with Firebase Auth and passes us the ID token.
export const signInWithSso = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z.object({ idToken: z.string().min(20).max(8192) }).parse(input),
  )
  .handler(async ({ data }) => {
    const { checkAttemptAllowed, recordFailedAttempt, clearAttempts } = await import(
      "@/integrations/firebase/session.server"
    );
    const { verifySsoToken, SsoError } = await import("@/integrations/firebase/sso.server");

    const ip =
      getRequest()?.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    const key = `sso:${ip}`;
    if (!checkAttemptAllowed(key)) {
      throw new Error("Too many attempts. Try again in a few minutes.");
    }

    let identity;
    try {
      identity = await verifySsoToken(data.idToken);
    } catch (e) {
      recordFailedAttempt(key);
      if (e instanceof SsoError) throw new Error(e.message);
      console.error("[sso] verification failed", e);
      throw new Error("Could not verify your Microsoft sign-in. Please try again.");
    }
    clearAttempts(key);
    return startSession(identity.email, identity.role);
  });
