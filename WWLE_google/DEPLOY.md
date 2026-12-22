# Deploy: WWLE Initiatives (Dev) on Cloud Run + Firebase Hosting

Project `automation-dev-596d2`, region `us-central1`. Shared with other apps, so this app
owns only its own names and never deploys rules, functions or other sites.

| Piece | Name |
|---|---|
| Cloud Run service | `wwle-initiatives` (single instance, public) |
| Artifact Registry repo | `wwle-initiatives` |
| Hosting site / target | `dev-wwle-initiatives` / `dev-wwle` (rewrites `**` to the Cloud Run service) |
| Database | RTDB, path `/wwle/...` in the shared instance (`FIREBASE_DATABASE_URL`) |
| Files | shared bucket (`FIREBASE_STORAGE_BUCKET`), folder `wwle/` |
| AI | Gemini via API key (`AR_LLM_KEY`), text `gemini-3.8-flash`, image `gemini-nano-banana-3` (auto-fallback to `gemini-3.5-flash-lite` / `gemini-nano-banana-2.1` if a model is unavailable; override with `AI_MODEL_<TASK>` / `AI_MODEL_<TASK>_FALLBACK`) |
| Sign-in | Microsoft SSO only (every signed-in user is an admin) |

## Secret Manager secrets (injected as env vars with the same names)

`AR_LLM_KEY`, `WWLE_Session_Secret`,
`FIREBASE_DATABASE_URL`, `FIREBASE_STORAGE_BUCKET`.
The Cloud Run runtime service account needs `roles/secretmanager.secretAccessor` on each,
access to the RTDB, and `roles/storage.objectAdmin` on the bucket.
Everyone who signs in with Microsoft is an admin; their email is shown as "last updated by".
SSO_ALLOWED_DOMAINS (optional) restricts email domains. A rotated secret needs a new revision.

## CI (`.github/workflows/deploy-dev.yml`)

Push to `dev`/`Dev` (changes under `WWLE_google/`) builds the image, deploys Cloud Run, then
deploys only Hosting target `dev-wwle`. GitHub Environment `Dev` needs the secret
`SERVICE_ACCOUNT_JSON_KEY` (deployer key for `automation-dev-596d2` with Cloud Run Admin,
Artifact Registry Admin, Service Account User, Firebase Hosting Admin).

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

## Microsoft SSO (same pattern as the Wonderful AI website)

Login page = "Sign in with Microsoft" (Firebase Auth popup) **and** the shared passwords.
The browser gets a Firebase ID token; the server verifies it with firebase-admin, requires
the `microsoft.com` provider and an approved e-mail domain, then issues the app's own
session. The Firebase project is shared, so the provider + domain checks are what gate access.

Setup:
- No GitHub secrets, Secret Manager entries or config values in the workflow are needed for SSO.
  The public Firebase web config is read by the login page at runtime from Firebase Hosting
  (`/__/firebase/init.json`); the Microsoft button appears once it loads. ID tokens are verified
  server-side with the Cloud Run runtime service account (no key). The Microsoft provider is
  already enabled for the project.
- **Firebase Console > Authentication > Settings > Authorized domains**: add
  `dev-wwle-initiatives.web.app` (one-time, shared project setting).
- Access rules live in the workflow's "Deploy to Cloud Run" step (`SSO_ALLOWED_DOMAINS`,
  `SSO_ADMIN_EMAILS`, lists separated by `;`). Defaults: wonderful.com, wonderful.com.mx,
  wonderful.company, wonderful.net; SSO users are members unless listed in `SSO_ADMIN_EMAILS`
  (currently satya.k, lohitha.veerapaneni, gaurav.raj, dushan.garg, robert.booth, nikhil.naga;
  the admin password still works).

SSO users appear as their e-mail in "last updated by".
