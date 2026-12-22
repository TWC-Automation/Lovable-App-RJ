// Microsoft SSO in the browser: Firebase Auth popup (Microsoft provider) -> Firebase ID
// token. The token is only used once, to ask our server for the app's own session
// (see signInWithSso in src/lib/auth.functions.ts); we do not keep the Firebase session.
//
// The public Firebase web config is NOT stored in this repo or the workflow: Firebase
// Hosting serves it for the site at /__/firebase/init.json, and we read it at runtime.
// The Firebase SDK is loaded on demand so it is not part of the normal page load.

interface WebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
}

let configPromise: Promise<WebConfig | null> | undefined;

/** Reads the Hosting-provided web config once; null when unavailable (button stays hidden). */
export function loadSsoConfig(): Promise<WebConfig | null> {
  configPromise ??= (async () => {
    try {
      const res = await fetch("/__/firebase/init.json", {
        headers: { Accept: "application/json" },
        cache: "no-store",
      });
      if (!res.ok) return null;
      const c = (await res.json()) as Partial<WebConfig>;
      if (!c.apiKey || !c.authDomain || !c.projectId || !c.appId) return null;
      // Warm the SDK now so the popup opens right after the click (popup blockers).
      void Promise.all([import("firebase/app"), import("firebase/auth")]);
      return { apiKey: c.apiKey, authDomain: c.authDomain, projectId: c.projectId, appId: c.appId };
    } catch {
      return null;
    }
  })();
  return configPromise;
}

/** Thrown when the user closes the popup; not an error worth showing. */
export class SsoCancelled extends Error {}

/** Opens the Microsoft sign-in popup and resolves to a Firebase ID token. */
export async function microsoftIdToken(): Promise<string> {
  const config = await loadSsoConfig();
  if (!config) throw new Error("Microsoft sign-in is not available right now.");

  const [{ getApp, getApps, initializeApp }, { getAuth, OAuthProvider, signInWithPopup }] =
    await Promise.all([import("firebase/app"), import("firebase/auth")]);

  // Own app name: never collides with another Firebase app instance in the page.
  const app = getApps().find((a) => a.name === "wwle-sso")
    ? getApp("wwle-sso")
    : initializeApp(config, "wwle-sso");
  const auth = getAuth(app);

  const provider = new OAuthProvider("microsoft.com");
  provider.setCustomParameters({ prompt: "select_account" });

  try {
    const result = await signInWithPopup(auth, provider);
    return await result.user.getIdToken();
  } catch (e) {
    const code = (e as { code?: string })?.code ?? "";
    if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
      throw new SsoCancelled();
    }
    if (code === "auth/popup-blocked") {
      throw new Error("The sign-in popup was blocked. Allow popups for this site and try again.");
    }
    if (code === "auth/unauthorized-domain") {
      throw new Error("This site is not yet authorized for Microsoft sign-in. Ask an administrator.");
    }
    throw new Error("Microsoft sign-in failed. Please try again.");
  } finally {
    // We only needed the token; do not leave a second login state in the browser.
    await auth.signOut().catch(() => undefined);
  }
}
