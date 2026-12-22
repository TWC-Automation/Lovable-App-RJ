import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { currentUser, saveSession } from "@/integrations/firebase/client";
import { signInWithSso } from "@/lib/auth.functions";
import { loadSsoConfig, microsoftIdToken, SsoCancelled } from "@/integrations/firebase/ssoBrowser";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign In — Wonderful Way Level Enterprise (WW LE)" },
      { name: "description", content: "Sign in to update Wonderful Way Level Enterprise (WW LE) initiatives." },
    ],
  }),
  component: AuthPage,
});

function FullScreenLoader({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 bg-background/95 backdrop-blur-sm"
    >
      <Loader2 className="h-10 w-10 animate-spin text-primary" aria-hidden="true" />
      <p className="text-sm font-semibold tracking-wide text-muted-foreground">{label}</p>
    </div>
  );
}

function AuthPage() {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  // The Microsoft button appears once Hosting's Firebase web config has loaded.
  const [ssoConfigured, setSsoConfigured] = useState(false);
  const [ssoChecked, setSsoChecked] = useState(false);
  // True from a successful sign-in until the home page has taken over, and while
  // an existing session is being checked, so the form never lingers on screen.
  const [redirecting, setRedirecting] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    void loadSsoConfig()
      .then((c) => setSsoConfigured(Boolean(c)))
      .finally(() => setSsoChecked(true));
  }, []);

  useEffect(() => {
    void currentUser()
      .then((user) => {
        if (user) {
          setRedirecting(true);
          navigate({ to: "/" });
        }
      })
      .finally(() => setChecking(false));
  }, [navigate]);

  const finishSignIn = (res: { token: string; exp: number; user: Parameters<typeof saveSession>[0]["user"] }) => {
    saveSession({ token: res.token, exp: res.exp, user: res.user });
    setRedirecting(true);
    navigate({ to: "/" });
  };

  const handleMicrosoft = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const idToken = await microsoftIdToken();
      const res = await signInWithSso({ data: { idToken } });
      finishSignIn(res);
    } catch (err) {
      if (err instanceof SsoCancelled) return;
      toast.error(err instanceof Error && err.message ? err.message : "Microsoft sign-in failed");
    } finally {
      setBusy(false);
    }
  };

  if (redirecting || checking) {
    return <FullScreenLoader label={redirecting ? "Signing you in…" : "Loading…"} />;
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-hero-gradient px-6 py-6">
      <div className="w-full max-w-md">
        <div className="overflow-hidden rounded-xl border border-border bg-card p-8 shadow-elevated">
          <BrandLogo variant="stacked" height={30} className="self-start" />
          <p className="kicker mt-8">Wonderful Way Level Enterprise (WW LE)</p>
          <h1 className="mt-2 text-2xl font-black tracking-tight text-foreground">
            Sign in to continue
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Use your Microsoft work account.
          </p>

          {ssoConfigured && (
            <button
              type="button"
              onClick={handleMicrosoft}
              disabled={busy}
              className="mt-6 flex w-full items-center justify-center gap-3 rounded-md border border-input bg-background px-4 py-2.5 text-sm font-bold text-foreground transition hover:bg-muted disabled:opacity-60"
            >
              {busy ? (
                <Loader2 className="h-[18px] w-[18px] animate-spin" aria-hidden="true" />
              ) : (
                <svg width="18" height="18" viewBox="0 0 21 21" aria-hidden="true">
                  <rect x="1" y="1" width="9" height="9" fill="#f25022" />
                  <rect x="11" y="1" width="9" height="9" fill="#7fba00" />
                  <rect x="1" y="11" width="9" height="9" fill="#00a4ef" />
                  <rect x="11" y="11" width="9" height="9" fill="#ffb900" />
                </svg>
              )}
              {busy ? "Please wait…" : "Sign in with Microsoft"}
            </button>
          )}

          {ssoChecked && !ssoConfigured && (
            <p className="mt-6 text-sm text-muted-foreground">
              Microsoft sign-in is not available on this address. Open the app from its main web
              address (the Firebase Hosting link) instead.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
