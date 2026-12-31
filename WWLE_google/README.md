# WPA WW L1 Initiatives Update

A quarterly initiatives tracker and presenter tool for Wonderful Pistachios & Almonds (WPA) Worldwide. The app centralizes Level‑1 initiative status across the business — Safety/Health/Wellness, Our People, Our Customers, Continuous Improvement, and Philanthropy — and turns owner updates into a leadership‑ready slide deck without any manual deck assembly.

## Overview

- **What it does:** Provides a single dashboard where initiative owners maintain status, methods, next actions, KPIs, and current results. Leadership reviews the same data in a full‑screen 1920×1080 presenter view organized by category with section divider slides.
- **Business value:** Replaces the recurring effort of building a quarterly WW review deck. One source of truth, parallel owner updates, and an always‑current presentation.
- **Audience:** WPA WW initiative leaders/owners and the executive team reviewing quarterly progress.

## Key Features

- Dashboard of all initiatives grouped by category, with status counts (On Track, Complete, At Risk, Stopped) and per‑initiative tiles showing a stable short code (e.g. `SHW-O #1`).
- Initiative detail page with methods table, next actions, current results, KPI chart/image, leader, and last‑updated metadata.
- Presenter view (`/present`) rendering native 1920×1080 slides: per‑category divider slides plus one slide per initiative, with keyboard navigation and fullscreen support.
- Presenter zoom: click a slide block (or press a key) to open it full screen — `Z` for the KPI chart, `1` Background & Goal Statement, `2` Methods, `3` Next Actions, `4` Current Results. Esc or a backdrop click closes; zoom affordances never appear in the PDF export or editor slide preview.
- User guide (`/help`): a plain-English walkthrough of every editing task, with code-drawn looping demos (no screenshots to maintain) built from CSS keyframes in `src/styles.css` (`demo-*` utilities) and components under `src/components/help/`. Topics come from `src/lib/help/topics.ts`; admin topics render only for admins. Each demo runs on a shared 8s loop, can be paused, and is disabled under `prefers-reduced-motion`. `HelpHint` question marks in the initiative editor deep-link to the matching topic anchor.



- **Add and reorder rows:** the add buttons (Add method, Add next action, Add row) sit directly under the last row, so a new row lands at the bottom. In Edit mode only, a grip beside the row number lets you drag Methods and Next Actions up or down; the `#` column renumbers by itself, and Save / Cancel keep or discard the new order. Current Results bullets are not draggable (they can be indented). Keyboard: Tab to the grip, Space, arrow keys, Space (`src/components/editor/SortableRows.tsx`, `@dnd-kit`).
- **Leaders list:** the home page sidebar lists every initiative leader with the number of initiatives they lead; click a name to filter, click again to clear. Joint leaders (`AM / KW`, `AM, KW`, `AM & KW`) count for each person (`src/lib/leaders.ts`).
- **Leader report (`/leader/$name`):** an at-a-glance page per leader: initiatives led with status totals, past due / upcoming / no-date rows, done and stopped counts, and rows they own in other initiatives ("Owner only"). Opened from the clipboard icon in the Leaders list or the "View [name]'s report" button. A row is past due when it has a real date before today and is not Complete or Stopped; month/day dates are read as the current year and free text such as "Q4" counts as no date (`src/lib/leaderReport.ts`, `src/routes/_authenticated/leader.$name.tsx`).
- **Per-row "No status"** option, a separate **Next Actions** section, and a larger **Back to dashboard** button on the initiative page.

- Section divider slides with brand imagery and quarter label (e.g. "Q2 2026").
- Stable initiative codes per subgroup (SHW-O, SHW-C, OP, OC-O, OC-GB, OC-GNB, CI-O, CI-C, P) surfaced on tiles, detail pages, and slides.
- Branded design system (WPA color tokens, logo variants, status iconography).
- Data persists in Firebase Realtime Database under `/wwle/...` (the original mock store and Lovable Cloud notes are historical).

## Tech Stack

- **Framework:** TanStack Start v1 (React 19, file‑based routing, SSR‑capable)
- **Build tool:** Vite 7
- **Styling:** Tailwind CSS v4 (via `src/styles.css` tokens) + shadcn/ui (Radix primitives)
- **Data/UI libs:** TanStack Query, Recharts, Lucide icons, React Hook Form, Zod, Sonner
- **Language:** TypeScript (strict)
- **Backend:** a 2nd-gen Cloud Function (`wwle_initiatives_app`, Node 22) running the Nitro server behind Firebase Hosting, Realtime Database, Cloud Storage, Firebase Auth (Microsoft SSO), Secret Manager, Gemini (API key)

## Project Tracking & Status

### Current Phase
Live on Google Cloud: Dev (https://dev-wwle-initiatives.web.app) and Prod (https://wwle-initiatives.web.app). Data is stored in Realtime Database, sign-in is Microsoft SSO, and all signed-in users can edit.

### Recent Updates
- Leader report page and Leaders list in the home sidebar, with counts and click-to-filter.
- Drag-to-reorder for Methods and Next Actions (Edit mode only); add buttons moved under the last row. Help page and demos updated.
- Initiative Builder reads PowerPoint, PDF (typed, scanned and mixed), Word and Excel files as well as photos, and merges the same method from a photo and a deck into one row.
- Per-row "No status", separate Next Actions section, bigger Back to dashboard button.
- Backend moved from Lovable/Supabase to Firebase Hosting + a 2nd-gen Cloud Function (`wwle_initiatives_app`).

### Next Steps / Roadmap
- Decide how "pillar leader" differs from "initiative owner" (only an initiative leader and a per-row owner are stored today).
- Type last names (instead of initials) into leader/owner fields so the Leaders list and reports read as names; names are matched exactly.
- Optional: store a year with dates so the report can tell last year's dates apart.
- Unit tests for `leaders.ts` and `leaderReport.ts`.

## Getting Started

### Prerequisites
- Node 22+ and npm (use `npm ci`; the lockfile is npm's)

### Install & run
```bash
npm ci
npm run dev          # start the dev server
npm run build        # production build
npm test             # unit tests
npm run lint         # eslint
```

### Environment variables
The Firebase web config is not stored in the repo: Hosting serves it at `/__/firebase/init.json`.
Server secrets (`AR_LLM_KEY`, `WWLE_Session_Secret`, `FIREBASE_DATABASE_URL`,
`FIREBASE_STORAGE_BUCKET`) are read at runtime from Secret Manager; an environment variable of the
same name wins for local runs. See **DEPLOY.md**.

### Deployment
Runs entirely on Google: Firebase Hosting (static files) in front of a 2nd-gen Cloud Function
(`wwle_initiatives_app`, codebase `wwle_initiatives`) that serves the app, plus Realtime Database,
Cloud Storage, Firebase Auth (Microsoft SSO only) and Gemini. Dev deploys from the `Dev` branch and
Prod from `main` (GitHub Actions). Build with `NITRO_PRESET=node-server`. Step-by-step in
**DEPLOY.md**.

---

_Tip for maintainers: keep the **Project Tracking & Status** section above current — update **Recent Updates** as you ship, and move shipped items off **Next Steps**._
## Quarter lock and revert

- **Lock & Advance** (Site Admin) snapshots all initiative content plus KPI chart image selections into `quarter_locks`, then advances the quarter label (Q4 rolls to Q1 of the next year).
- **Revert to this quarter** performs a true content rollback: every initiative is rewritten from the snapshot, initiatives created after the lock are removed, and KPI image selections revert. It requires a three-step confirmation ending in typing the quarter label.
- Before any rollback, the current live state is captured into `quarter_drafts` (admin-only). Restoring that saved state undoes the revert and returns to the later quarter.

## Pillar summary slide (initiative scorecard)

Each pillar gets one executive scorecard slide in Present mode and the PDF export
(`src/components/slide/SectionSummarySlide.tsx`).

- **Deterministic layer** (`src/lib/pillarSummary.ts`): status counts, subgroup
  grouping in stored initiative order, and word-budget truncation. Status, icons,
  labels and colours come only from stored values via `StatusIcon` / `STATUS_META`.
  `sortExceptionFirst` is still exported but the slide keeps stored order so codes
  read sequentially (SHW-O #1 before SHW-O #2) and both columns stay in step.
- **AI narrative layer**: `POST /api/pillar-summary` (`src/routes/api/pillar-summary.ts`)
  condenses existing initiative text into a headline and per-initiative progress /
  attention / ask lines for the left column only. Prompt and strict
  parsing live in `src/lib/pillar-summary-prompt.ts`; unknown ids and status-like
  fields are discarded. AI never assigns status or invents facts.
- **Areas Requiring Attention** (right column, equal half of the slide): fully
  deterministic. Lists every Methods row stored as At Risk or Stopped, grouped by
  initiative in the same stored order, with verbatim (word-limited) description and
  timing shown in red when the row is flagged as delayed. The status icon (blue
  triangle / red X) is the bullet itself — no extra dash marker. Next Actions are
  not included.
- **Column linkage** (no drawn connector lines): matched order, shared shade, shared
  key, facing chevrons. Each flagged initiative gets a pair color derived from its
  stored status — a blue step from `AT_RISK_COLORS` for At Risk, a red step from
  `STOPPED_COLORS` for Stopped (`pairColorForStatus`, cycling within the ramp).
  Each ramp is one hue stepped only in lightness, so a different shade reads as a
  different item, never as a different status. Both columns paint the same colored
  left rail and light tint; the left row ends with an `N methods ›` pointer and the
  right block opens with a matching `‹` caret in the same colour, so the eye
  completes the link across the gutter. Right-column titles render bold black in
  their stored capitalization. Literal hex values keep browser, dark mode and PDF
  identical.


- **Failure path**: the slide always renders titles, stored statuses, counts and
  reported results text; a failed or pending generation shows a neutral note instead.
- Summaries are cached per pillar content fingerprint (`src/lib/pillarSummary.service.ts`)
  and pre-fetched once before PDF rasterisation.

## Initiative Builder (admin only)

- **Pillar KPI snip:** the AI also returns `pillarKpiBox` (0–1 fractions of a source photo). It is saved on the draft as `pillarKpiSnip`; admins can adjust, draw or remove it on the draft card. Draft template exports crop it in the browser (`src/lib/kpi-snip.ts`) and embed it in the Pillar KPIs box of the PDF and Excel files. Live-initiative templates stay text-only.

`/admin/initiative-builder` turns photographed planning sheets into new initiatives.

- **Document intake:** besides photos, the Builder reads PowerPoint, PDF (typed, scanned, or with pictures), Word and Excel files (`src/lib/documentIntake/`: one reader per file type, `chunking.ts` splits long files so each AI call stays under the 60 s Hosting limit, `merge.ts` / `combine.ts` merge the same initiative or method across files into one row). Photos and files can be mixed for one output. The Supabase / "AI Gateway" wording below is historical: the extract call now runs in the Cloud Function with a Gemini key from Secret Manager.

- Upload PNG/JPG/WebP photos into the private `initiative-intake` storage bucket
  (admin-only RLS on `storage.objects`). Select the images that belong together —
  one sheet, several pages of one initiative, or one sheet listing several.
- `POST /api/initiative-intake/extract` (`src/routes/api/initiative-intake/extract.ts`)
  authenticates the bearer token, re-checks the admin role, throttles per user,
  restricts inputs to signed URLs inside that bucket (SSRF guard), and asks the AI
  Gateway to transcribe the sheets. Prompt and response parser live in
  `src/lib/initiative-intake-prompt.ts`.
- **Accuracy**: every transcribed value carries the AI's own list of uncertain
  substrings. Those render highlighted in `UncertainField`; a draft cannot be
  published until each flag is either reworded or explicitly confirmed as correct,
  and a title and pillar are set (`readyToPublish` in `src/lib/initiativeIntake.ts`).
- Extraction calls go through the service layer
  (`src/lib/initiative-intake.service.ts`), never `fetch` from a component.

### Saved draft year, preview and publishing

- Drafts are stored server-side in `initiative_drafts` (admin-only RLS), keyed by
  `target_year`, so the draft survives reloads and every admin works on the same
  draft. Editing autosaves after a short pause; the header shows "Saving draft…" /
  "Draft saved". Server functions live in `src/lib/initiative-drafts.functions.ts`
  (`listDrafts`, `upsertDraft`, `deleteDraft`, `publishDraftYear`).
- **Preview** maps drafts onto the live `Initiative` model (`draftsToInitiatives` in
  `src/lib/initiative-drafts.ts`) and reuses `ArchiveReviewDialog`, so the draft year
  is reviewed in the real divider / pillar-summary / initiative slides.
- **Publish** is on demand and repeatable. `publishDraftYear` re-checks the admin
  role, requires the year typed back, and skips drafts that still need review
  (`splitForPublish`). The first publish for a year snapshots the live year into
  `quarter_locks`, clears the live initiatives and KPI images, sets the app to
  Q1 of the target year, and records the year in `draft_year_publishes`.
  Later publishes only update the initiatives that came from a draft
  (`published_slug`) and add new ones — quarterly progress, statuses and KPI charts
  elsewhere are untouched, and nothing is re-archived.
- Draft cards show "Not published", "Published" or "Edited since publishing"
  (`publishState`). Deleting a draft never removes the live initiative it created.
- Nothing reaches the home page until an admin publishes. The previous year stays
  available under Site Admin → Quarter management: "View all data" opens the archived
  slides, "Revert to this quarter" restores it exactly.

## Planning-template downloads (PDF and Excel)

The printed planning worksheet is reproduced as a downloadable file, one page (PDF)
or worksheet (Excel) per pillar sub-category — pillars that declare `subgroupOrder`
(Safety, Health & Wellness; Our Customers; Continuous Improvement) get one page per
sub-category, while Our People and Philanthropy stay a single page:

- `src/lib/template-sheet/build.ts` builds the shared `PillarSheet` model from live
  initiatives (`buildPillarSheets`) or from Builder drafts (`buildDraftSheets`,
  drafts with no pillar land in an "Unassigned" sheet). Each sheet carries
  `subgroup` and a `sheetTitle` ("Pillar — Sub-category"), initiative numbering
  restarts per page, rich-text markup is flattened, and each initiative ends with a
  blank method row, as in the template.
- `export-pdf.ts` (jsPDF + jspdf-autotable) renders the light-green pillar band,
  the dark-blue header row and initiative cells merged across their method rows.
  `export-xlsx.ts` (ExcelJS) mirrors it with merged cells, fills, borders and
  frozen header rows.
- `TemplateSheetMenu` offers the PDF/Excel choice and lives only on the admin
  Initiative Builder page: "Template – Current initiatives" for all live
  initiatives, and "Template – Drafts" for the current drafts.

- Template-only fields: `controlItem`, `supportingMembers` and `signOffs` per method
  (stored in the existing `methods` JSON, editable in the initiative editor and the
  Builder), plus per-pillar `goal_statement` and `kpis` in the admin-writable
  `pillar_info` table (`src/lib/pillar-info/`). The Builder saves pillar goal/KPI
  text when drafts are published.


## Export: published template and source images
Each Builder publish saves a frozen copy (`published_template_snapshots`). The Export menu offers every member
"Published template (original, PDF)" and "Published source images (PDF)" built from the latest copy; republishing
replaces it. Pictures in a published copy are never deleted by the Builder upload tray.

## Editor reliability

- KPI charts can be added with **Edit > Add KPI**. Upload, crop, image selection,
  and removal remain previews until **Save**. **Cancel** discards these changes.
  Initiative content and chart selections commit together with a concurrency check.
- The updater is taken from the authenticated session, never from the previous editor.
- Builder edits immediately show as pending. Failed saves offer Retry, navigation
  warns about pending edits, and publishing waits for saves to finish.
- Newly extracted initiatives retain their per-photo attribution. Legacy batches
  without reliable attribution use neutral source-sheet captions.
- Layout version 2 widens PDF owner columns and wraps names at word boundaries.
  Already finalized archive PDFs remain unchanged.
