// Server only: verifies the signed session token and returns the caller's identity.
import { verifySessionToken } from "./session.server";

export interface AuthedUser {
  userId: string;
  email: string | null;
  roles: string[];
  isAdmin: boolean;
}

/** Extracts a token from `Authorization: Bearer` or, for <img>/download URLs, `?t=`. */
export function tokenFromRequest(request: Request | undefined): string {
  const header = request?.headers.get("authorization") ?? "";
  if (header.startsWith("Bearer ")) return header.slice(7).trim();
  if (request?.url) {
    try {
      return new URL(request.url).searchParams.get("t")?.trim() ?? "";
    } catch {
      /* fall through */
    }
  }
  return "";
}

/** Shared by server functions and /api routes. Throws "Unauthorized..." errors. */
export async function verifyRequestAuth(request: Request | undefined): Promise<AuthedUser> {
  const token = tokenFromRequest(request);
  if (!token) throw new Error("Unauthorized: No token provided");
  const session = await verifySessionToken(token);
  if (!session) throw new Error("Unauthorized: Invalid or expired session");
  const isAdmin = session.role === "admin";
  return {
    userId: session.sub,
    // The sign-in name is used wherever the app shows "last updated by".
    email: session.name,
    roles: isAdmin ? ["admin"] : ["user"],
    isAdmin,
  };
}
