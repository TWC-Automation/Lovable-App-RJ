# Deploy: WWLE Initiatives as a Cloud Function + Firebase Hosting (Dev and Prod)

Two environments, same code, region `us-central1`. Both projects are shared with other apps, so
this app owns only its own names and never deploys rules or other apps' functions or sites.

| | Dev | Prod |
|---|---|---|
| GCP project | `automation-dev-596d2` | `automation-prod-8eed4` |
| Workflow | `deploy-dev.yml` (push to `Dev`) | `deploy-prod.yml` (push to `main`) |
| GitHub Environment | `Dev` | `Prod` |
| Hosting site / target | `dev-wwle-initiatives` / `dev-wwle` | `wwle-initiatives` / `prod-wwle` |
| URL | https://dev-wwle-initiatives.web.app | https://wwle-initiatives.web.app |

| Piece | Name |
|---|---|
| Function codebase | `wwle_initiatives` (unique; deploys are filtered to it) |
| Function (2nd gen) | `wwle_initiatives_app` -> Cloud Run service `wwle-initiatives-app` (max 1 instance, 1 GiB, public) |
| Hosting | serves static files from `.output/public`, rewrites everything else (`**`) to the function |
| Database | RTDB, path `/wwle/...` in the shared instance (`FIREBASE_DATABASE_URL`) |
| Files | shared bucket (`FIREBASE_STORAGE_BUCKET`), folder `wwle/` |
| AI | Gemini via API key (`AR_LLM_KEY`), text `gemini-3.8-flash`, image `gemini-nano-banana-3` (auto-fallback to `gemini-3.5-flash-lite` / `gemini-nano-banana-2.1` if a model is unavailable; override with `AI_MODEL_<TASK>` / `AI_MODEL_<TASK>_FALLBACK`) |
| Sign-in | Microsoft SSO only (every signed-in user is an admin) |

How it runs: the app is a TanStack Start / Nitro Node server (`NITRO_PRESET=node-server`). CI builds
it, copies `.output/server` into `functions/server`, and deploys `functions/index.js`, which starts
that server inside the function and forwards requests to it (request bodies are forwarded from
`req.rawBody`, because Cloud Functions parses them first). `firebase-admin` and `@google/genai` are
installed by Cloud Build from `functions/package.json`; the traced `node_modules` is not shipped.

The old Cloud Run service `wwle-initiatives` (Dockerfile, no longer deployed by CI) is left in place
in Dev, now unused. The function is verified on Dev and Prod, so it can be deleted.

## Secrets (Secret Manager, same names in each project)

`AR_LLM_KEY`, `WWLE_Session_Secret`, `FIREBASE_DATABASE_URL`, `FIREBASE_STORAGE_BUCKET`.
They are read at runtime from Secret Manager with the function's service account (the default
compute service account, which needs `roles/secretmanager.secretAccessor`, access to the RTDB and
`roles/storage.objectAdmin` on the bucket). An environment variable with the same name wins
(local dev, tests). A rotated secret is picked up when an instance restarts (or on redeploy).
Everyone who signs in with Microsoft is an admin; their email is shown as "last updated by".
`SSO_ALLOWED_DOMAINS` (optional env var) restricts email domains.

## CI (`.github/workflows/deploy-dev.yml`, `deploy-prod.yml`)

Push to `Dev` (dev) or `main` (prod), with changes under `WWLE_google/`: build the app, copy the
server into the function, then
`firebase deploy --only functions:wwle_initiatives:wwle_initiatives_app,hosting:<target>`.
No `--force`, so nothing else in the project is deleted or changed. Each GitHub Environment (`Dev`,
`Prod`) needs the secret `SERVICE_ACCOUNT_JSON_KEY`: a deployer key for that project with Cloud
Functions Admin, Service Account User, Cloud Build Editor and Firebase Hosting Admin.

## Prod setup (one time, in `automation-prod-8eed4`)

1. GitHub: Environment `Prod` with secret `SERVICE_ACCOUNT_JSON_KEY` (roles above).
2. APIs enabled: Cloud Functions, Cloud Build, Artifact Registry, Cloud Run, Secret Manager,
   Realtime Database, Cloud Storage (already on in Prod).
3. Secret Manager: the four secrets above. Prod default compute service account
   (`<project-number>-compute@developer.gserviceaccount.com`) has `secretAccessor`, RTDB access
   and `storage.objectAdmin` on the bucket.
4. Firebase Console > Authentication: Microsoft provider enabled (prod Azure app, with admin
   consent in the tenant), `wwle-initiatives.web.app` in Authorized domains, and the Azure redirect
   URI `https://automation-prod-8eed4.firebaseapp.com/__/auth/handler` added.
5. Firebase Console > Project settings > Your apps: a Web app (`WWLE-Initiatives`) linked to the
   Hosting site `wwle-initiatives`. Without it `/__/firebase/init.json` has no `appId` and the
   Microsoft button stays hidden (the file is cached for up to an hour; a Hosting redeploy
   refreshes it).
6. Hosting site `wwle-initiatives` exists. The first push to `main` deploys it.

The Prod workflow passes `--force` (still limited by `--only` to this codebase and function): without
it the deploy errors at the end because Prod has no Artifact Registry cleanup policy. This is the
same as the Wonderful-AI-Website repo. It sets a cleanup policy on the shared `us-central1` repo.

## First run

Seeding is optional. If the app-state record is missing, the first publish, lock, revert or
settings change creates it (Q1 of the current year). To set a specific starting quarter instead,
seed it once (needs ADC and the two FIREBASE_* values exported):

```bash
GOOGLE_CLOUD_PROJECT=automation-dev-596d2 FIREBASE_DATABASE_URL=... FIREBASE_STORAGE_BUCKET=... \
  npx tsx scripts/bootstrap-admin.ts --quarter 4 --year 2026
```

Branding: the logo is `public/brand/wonderful-co-logo.png`. Slide dividers and the cover use
built-in brand-green gradients and the favicon is an inline SVG, so no other image files are needed.

## Local

`npm ci && USE_MEMORY_DB=1 WWLE_Session_Secret=<32+ chars> npm run dev`
(file upload and AI need the real bucket and key).

To try the function locally: `NITRO_PRESET=node-server npm run build`, copy `.output/server` to
`functions/server` (delete its `node_modules`), `npm ci --prefix functions`, then run
`@google-cloud/functions-framework --source=functions --target=wwle_initiatives_app` with the same
environment variables.

## Microsoft SSO (same pattern as the Wonderful AI website)

Login page = "Sign in with Microsoft" (Firebase Auth popup) only. The browser gets a Firebase ID
token; the server verifies it with firebase-admin, requires the `microsoft.com` provider and an
e-mail (plus the optional domain allow-list), then issues the app's own session. The Firebase
project is shared, so the provider check gates access.

Setup:
- No GitHub secrets or workflow config are needed for SSO. The public Firebase web config is read
  by the login page at runtime from Firebase Hosting (`/__/firebase/init.json`); the Microsoft
  button appears once it loads. ID tokens are verified server-side with the function's service
  account (no key). The Microsoft provider is already enabled for the project (the Azure app must
  have admin consent in the tenant).
- **Firebase Console > Authentication > Settings > Authorized domains**: add the site domain
  (`dev-wwle-initiatives.web.app` for Dev, `wwle-initiatives.web.app` for Prod).

SSO users appear as their e-mail in "last updated by".
