// Server only. Config and secrets are read from environment variables.
//
// On Cloud Run the deploy workflow injects the Secret Manager secrets as env vars with
// the same names (`--set-secrets=NAME=NAME:latest`), so nothing here talks to Secret
// Manager directly and no secret value is stored in the repo or the image. A rotated
// secret takes effect on the next revision (re-run the deploy workflow).
//
// Locally: export the same variables (see DEPLOY.md), or USE_MEMORY_DB=1 for tests.
import process from "node:process";

export async function getSecret(name: string): Promise<string> {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(
      `Missing config "${name}". It must be set as an environment variable (on Cloud Run: ` +
        `mapped from the Secret Manager secret of the same name).`,
    );
  }
  return value;
}
