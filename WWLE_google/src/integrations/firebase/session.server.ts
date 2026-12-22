// Server only. Signed session tokens for Microsoft SSO sign-ins.
//
// After SSO succeeds the server mints a token signed with WWLE_Session_Secret
// (HMAC-SHA256). The token carries the display name, role and expiry; nothing is stored
// server-side. Rotating WWLE_Session_Secret signs everyone out.
import { createHmac, timingSafeEqual } from "node:crypto";
import { getSecret } from "./secrets.server";

export const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

export type SessionRole = "admin" | "member";

export interface Session {
  /** Stable id: "<role>:<normalized name>". Role is part of the id on purpose, so a
   *  member identity can never inherit an admin's row in user_roles. */
  sub: string;
  name: string;
  role: SessionRole;
  exp: number;
}

const b64url = (buf: Buffer) => buf.toString("base64url");

function safeEqual(a: string, b: string): boolean {
  const ha = createHmac("sha256", "cmp").update(a).digest();
  const hb = createHmac("sha256", "cmp").update(b).digest();
  return timingSafeEqual(ha, hb);
}

async function sign(payload: string): Promise<string> {
  const secret = await getSecret("WWLE_Session_Secret");
  return b64url(createHmac("sha256", secret).update(payload).digest());
}

export function normalizeName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ").slice(0, 120);
}

export async function createSessionToken(name: string, role: SessionRole): Promise<Session & { token: string }> {
  const clean = normalizeName(name);
  const session: Session = {
    sub: `${role}:${clean}`,
    name: name.trim().slice(0, 120),
    role,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const payload = b64url(Buffer.from(JSON.stringify(session)));
  return { ...session, token: `${payload}.${await sign(payload)}` };
}

/** Returns the session for a valid, unexpired token, else null. */
export async function verifySessionToken(token: string): Promise<Session | null> {
  const [payload, sig, extra] = token.split(".");
  if (!payload || !sig || extra !== undefined) return null;
  let expected: string;
  try {
    expected = await sign(payload);
  } catch {
    return null;
  }
  if (!safeEqual(sig, expected)) return null;
  try {
    const s = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Session;
    if (typeof s.sub !== "string" || (s.role !== "admin" && s.role !== "member")) return null;
    if (typeof s.exp !== "number" || s.exp < Date.now()) return null;
    return s;
  } catch {
    return null;
  }
}

// Slow down sign-in guessing: per-process attempt counter per key.
const attempts = new Map<string, { count: number; resetAt: number }>();
const MAX_ATTEMPTS = 8;
const WINDOW_MS = 10 * 60 * 1000;

export function checkAttemptAllowed(key: string): boolean {
  const now = Date.now();
  const a = attempts.get(key);
  if (!a || a.resetAt < now) return true;
  return a.count < MAX_ATTEMPTS;
}
export function recordFailedAttempt(key: string): void {
  const now = Date.now();
  const a = attempts.get(key);
  if (!a || a.resetAt < now) attempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
  else a.count += 1;
}
export function clearAttempts(key: string): void {
  attempts.delete(key);
}
