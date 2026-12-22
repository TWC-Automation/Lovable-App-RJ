import { useEffect, useState } from "react";
import { onSessionChange, currentUser, type SessionUser } from "@/integrations/firebase/client";

/** Shape the app reads from the signed-in user (kept from the Supabase version). */
export interface AppUser {
  id: string;
  email: string | null;
}

export interface CurrentUser {
  user: AppUser | null;
  isAdmin: boolean;
  loading: boolean;
}

const toAppUser = (u: SessionUser | null): AppUser | null =>
  u ? { id: u.uid, email: u.email } : null;

export function useCurrentUser(): CurrentUser {
  const [session, setSession] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    void currentUser().then((u) => {
      if (cancelled) return;
      setSession(u);
      setLoading(false);
    });
    const unsubscribe = onSessionChange((u) => setSession(u));
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  // The role comes from the signed token the server issued; server functions
  // re-check it on every call, so this only drives what the UI shows.
  return { user: toAppUser(session), isAdmin: session?.role === "admin", loading };
}
