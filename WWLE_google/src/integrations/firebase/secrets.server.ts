// Server only. Config and secrets for the app.
//
// Order: 1) an environment variable with the secret's name (local dev, tests, or when a
// host injects the secret), 2) the Secret Manager secret of the same name in the current
// project, read at runtime with the service's own credentials (the Cloud Function's
// runtime service account needs roles/secretmanager.secretAccessor). Nothing is stored
// in the repo or the build. A rotated secret takes effect when an instance restarts
// (redeploy, or wait for the instance to be recycled).
//
// Locally: export the same variables (see DEPLOY.md), or USE_MEMORY_DB=1 for tests.
import process from "node:process";

const cache = new Map<string, string>();

async function readFromSecretManager(name: string): Promise<string> {
  const project = process.env.GOOGLE_CLOUD_PROJECT || process.env.GCLOUD_PROJECT;
  if (!project) return "";
  try {
    const { applicationDefault } = await import("firebase-admin/app");
    const { access_token: token } = await applicationDefault().getAccessToken();
    const res = await fetch(
      `https://secretmanager.googleapis.com/v1/projects/${encodeURIComponent(project)}` +
        `/secrets/${encodeURIComponent(name)}/versions/latest:access`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    if (!res.ok) {
      console.error(`[secrets] could not read "${name}" from Secret Manager (HTTP ${res.status})`);
      return "";
    }
    const body = (await res.json()) as { payload?: { data?: string } };
    return Buffer.from(body.payload?.data ?? "", "base64").toString("utf8").trim();
  } catch (e) {
    console.error(`[secrets] could not read "${name}" from Secret Manager`, e);
    return "";
  }
}

export async function getSecret(name: string): Promise<string> {
  const fromEnv = process.env[name]?.trim();
  if (fromEnv) return fromEnv;
  const cached = cache.get(name);
  if (cached) return cached;
  const value = await readFromSecretManager(name);
  if (!value) {
    throw new Error(
      `Missing config "${name}". Set it as an environment variable, or create a Secret ` +
        `Manager secret with this name that the service account can read.`,
    );
  }
  cache.set(name, value);
  return value;
}
