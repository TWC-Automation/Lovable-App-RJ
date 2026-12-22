import process from "node:process";
import { adminApp } from "./admin.server";
import type { SessionRole } from "./session.server";

// Microsoft SSO: the browser signs in with Firebase Auth (Microsoft provider) and sends
// the Firebase ID token here. We verify it with firebase-admin, check the provider and e-mail,
// and the caller then mints the app's own session token (see signInWithSso).
//
// The Firebase project is shared with other apps, so a valid ID token is NOT proof that
// the user belongs to this app: we also require the Microsoft provider and an e-mail
// (plus the optional domain allow-list).

/** Splits a list env var on ';', ',' or whitespace; lower-cases and drops empties. */
function envList(name: string): string[] {
  return (process.env[name] ?? "")
    .split(/[;,\s]+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Optional e-mail domain allow-list (SSO_ALLOWED_DOMAINS, domains without the '@').
 * Empty (the default) means no domain restriction: the Azure app registration decides who
 * can sign in with Microsoft, so any domain it admits (wonderful.com, fijiwater.com, ...) works.
 */
export function allowedDomains(): string[] {
  return envList("SSO_ALLOWED_DOMAINS").map((d) => d.replace(/^@/, ""));
}

export function isAllowedEmail(email: string): boolean {
  const at = email.lastIndexOf("@");
  if (at < 1) return false;
  const domains = allowedDomains();
  return domains.length === 0 || domains.includes(email.slice(at + 1).toLowerCase());
}

/** Everyone who signs in with Microsoft is an admin. */
export function roleForSsoEmail(_email: string): SessionRole {
  return "admin";
}

export class SsoError extends Error {}

export interface SsoIdentity {
  email: string;
  name: string;
  role: SessionRole;
}

/** Verifies a Firebase ID token from the Microsoft provider and applies the access rules. */
export async function verifySsoToken(idToken: string): Promise<SsoIdentity> {
  const { getAuth } = await import("firebase-admin/auth");
  let decoded;
  try {
    decoded = await getAuth(await adminApp()).verifyIdToken(idToken);
  } catch {
    throw new SsoError("Your Microsoft sign-in expired or was invalid. Please try again.");
  }

  if (decoded.firebase?.sign_in_provider !== "microsoft.com") {
    throw new SsoError("Please sign in with your Microsoft work account.");
  }
  const email = (decoded.email ?? "").trim().toLowerCase();
  if (!email || !isAllowedEmail(email)) {
    throw new SsoError("Access denied. Your account is not authorized for this app.");
  }
  const displayName = typeof decoded.name === "string" ? decoded.name.trim() : "";
  return { email, name: displayName || email, role: roleForSsoEmail(email) };
}
