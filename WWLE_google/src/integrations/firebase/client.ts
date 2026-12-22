// Browser session for the Microsoft SSO sign-in. The server returns a signed
// token (see session.server.ts); it is kept in localStorage and sent as
// `Authorization: Bearer` on every server call. File URLs use `?t=<token>`
// because <img> tags cannot send headers.
//
// (The module keeps its old path/function names so existing imports keep working.)
const STORAGE_KEY = "wwle_session";
const EVENT = "wwle-session-change";

export interface SessionUser {
  /** Stable id, "<role>:<name>". */
  uid: string;
  /** The name the person typed at sign-in (shown as "last updated by"). */
  email: string;
  role: "admin" | "member";
}

interface StoredSession {
  token: string;
  exp: number;
  user: SessionUser;
}

function read(): StoredSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as StoredSession;
    if (!s.token || s.exp < Date.now()) {
      window.localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return s;
  } catch {
    return null;
  }
}

function notify() {
  window.dispatchEvent(new Event(EVENT));
}

export function saveSession(s: StoredSession): void {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  notify();
}

export function signOutSession(): void {
  window.localStorage.removeItem(STORAGE_KEY);
  notify();
}

/** Signed-in user (null if signed out or the session expired). */
export async function currentUser(): Promise<SessionUser | null> {
  return read()?.user ?? null;
}

/** Session token for server calls, or null when signed out. */
export async function idToken(): Promise<string | null> {
  return read()?.token ?? null;
}

/** Authorization header for fetch() calls to our own /api routes. */
export async function authHeaders(): Promise<Record<string, string>> {
  const token = await idToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/** Calls back when the user signs in/out (this tab or another). Returns an unsubscribe. */
export function onSessionChange(cb: (user: SessionUser | null) => void): () => void {
  const handler = () => cb(read()?.user ?? null);
  window.addEventListener(EVENT, handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener(EVENT, handler);
    window.removeEventListener("storage", handler);
  };
}
