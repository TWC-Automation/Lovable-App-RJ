# Exception-first pillar summary slide

## Inspection summary (verified in the codebase)

**Style system / tokens** — `src/styles.css` defines all colors as tokens (`--primary`, `--muted-foreground`, `--border`, `--card`, plus `--status-on-track`, `--status-complete`, `--status-at-risk`, `--status-stopped`), typography is Nunito Sans via `--font-sans` / `--font-display`. Slide chrome lives in `src/components/slide/SlideChrome.tsx` (green `SlideHeaderBar`, `copyrightLine`), WPA green is `#94C83D`, slides are fixed 1920x1080 with `useFitScale` for auto-shrink and `ScaledSlide` for viewport fitting.

**Status components (exact, reused as-is)** — `src/components/status/StatusIcon.tsx`:

| stored value | label (`STATUS_META`) | icon | color token |
|---|---|---|---|
| `on_track` | On Track | open circle | `--status-on-track` (green) |
| `complete` | Complete | circle + slash | `--status-complete` (green) |
| `at_risk` | At Risk | triangle outline | `--status-at-risk` (blue `#1F6FB2`) — the blue triangle |
| `stopped` | Stopped | X | `--status-stopped` (red `#C8102E`) — the red X |

`StatusIcon` and `STATUS_META` are the only sources used; no icon is recreated, renamed, recolored, or remapped.

**Components reused** — `StatusIcon`, `STATUS_META`, `SlideHeaderBar`, `copyrightLine`, `RichText` / `stripRichText`, `useFitScale`, `CATEGORIES` / `orderCategoryInitiatives`, `buildDeckEntries`.

**Data fields available per initiative** (`initiatives` table → `Initiative`): `title`, `slug`, `category`, `subgroup` (the stable workstream grouping), `leader`, `overallStatus`, `background`, `goal`, `currentResults`, `methods[]` (description, owner, timing, `timingAlert`, status), `nextActions[]` (description, owner, `due`, `timingAlert`, status), `kpis[]`, `updatedAt`, `updatedBy`.

**Requested data that is NOT stored** — no separate risk / issue / blocker / dependency / decision-needed / support-requested fields, no priority, no milestone records, no per-quarter update history, no "active" flag, no prior-period values (only locked-quarter snapshots). Consequence: attention and support content is derived only from existing text (`currentResults`, `methods`/`nextActions` with `timingAlert`, plus `background`/`goal` as context) — nothing is invented. Support Snapshot items appear only where that source text explicitly names a blocker, dependency, decision, or ask; otherwise the neutral empty state renders. No schema change.

**Surface** — the app has no separate pillar landing page: the pillar summary is the summary slide in `src/components/slide/SectionSummarySlide.tsx`, shown in Present mode (`/present`) and in the PDF export, one per pillar, before that pillar's initiative slides. That is the page being replaced. Presentation view already hides nav, editing, filters, and metadata, and the home page stays untouched.

**Reference image** — used only for information hierarchy, initiative-first organization, exception-first sorting, and the ~75/25 portfolio-to-snapshot relationship. No colors, fonts, icons, labels, card styles, radii, shadows, spacing, legends, or arrows are taken from it.

**Confirmed unchanged** — auth/permissions, routes, editor and update template, stored statuses and their definitions/labels/colors/icons, initiative detail pages, database schema, unrelated components.

## What gets built

### 1. Rebuilt summary slide (`SectionSummarySlide`)

Replaces the current three-column Major Themes / Key Results / Next Steps layout with an exception-first scorecard:

- **Top band** — existing pillar title treatment, pillar pill, reporting quarter, one AI conclusion headline (max 18 words), and a restrained inline count strip built in app code: total, On Track, At Risk, Stopped, Complete (reusing the existing small `StatusIcon` + count pattern already on this slide). No oversized KPI cards.
- **Left column (~75%)** — every initiative in the pillar, grouped under existing `subgroup` headings when the category declares them (`subgroupOrder`), otherwise one flat list. Sorted deterministically from the stored status: `stopped` → `at_risk` → `on_track` → `complete`; within a group, existing Home order.
  - Exception rows (`stopped`, `at_risk`): status icon + label, code + title, progress summary and attention line (each max 30 words), and the ask when one exists. Emphasis comes from type weight, row size, and the existing border/divider patterns only — no new tints, colored borders, or alert boxes.
  - `on_track` / `complete` rows: compact single line — status icon + label, title, one progress statement (max 20 words).
- **Right column (~25%)** — "Support Snapshot" in the existing quiet panel treatment: at most three items, each naming the initiative, the specific issue/dependency/decision, the support required, and a stored date when one exists. Empty state: "No executive intervention currently identified."
- Auto-fit via the existing `useFitScale` so all initiatives fit one 16:9 slide; exception rows never compact away, on-track rows compact first, and any overflow is stated explicitly rather than silently hidden.
- Detail-page links render on the interactive Present view (`/initiative/$slug`) and are inert in the PDF.

### 2. Deterministic layer

Counts by status, totals, latest update date, stale/missing-update flags, reporting period, owners and stored dates are all computed in app code — never by AI.

### 3. AI narrative layer

- New server route `src/routes/api/pillar-summary.ts`, following the existing `api/kpi/suggest-title.ts` pattern: bearer-token auth, Zod-validated body, per-user throttle, Lovable AI gateway with `LOVABLE_API_KEY`.
- Prompt and JSON parsing/validation live in a testable `src/lib/pillar-summary-prompt.ts`, returning exactly the requested shape (`pillarHeadline`, `initiatives[]` with `progressSummary` / `attentionSummary` / `supportNeeded`, `supportSnapshot[]`, `dataQualityNote`), merged back onto initiatives by stored id.
- Guardrails in the prompt and enforced on parse: status, icons, colors, labels are never AI-controlled; no invented dates, owners, milestones, percentages, or generic asks; word limits truncated deterministically; "No current progress update available." when an initiative has no usable text.
- Summaries are fetched per pillar and cached in the query client, so Present mode and the PDF export share one generation pass; the export awaits them before rasterizing.
- Failure/loading path: the slide always renders pillar title, period, initiative names, exact stored statuses and icons, counts, and existing source text, with a "Summary unavailable" note. An AI error never blocks the page.

## Technical notes

- Files: rewrite `src/components/slide/SectionSummarySlide.tsx`; add `src/lib/pillarSummary.ts` (deterministic aggregation + sort), `src/lib/pillar-summary-prompt.ts` (prompt + response schema), `src/lib/pillarSummary.service.ts` (query hook), `src/routes/api/pillar-summary.ts`.
- Touch `src/routes/_authenticated/present.tsx` and `src/lib/exportSlidesPdf.ts` only to pass the summary data into the slide.
- Unit tests in `src/lib/__tests__/`: status sort order, count aggregation, word-limit truncation, AI response validation/rejection of invented statuses, empty/one/twelve-initiative and missing-update cases.
- Manual verification in the browser across the listed states (0/1/4/12+ initiatives, on-track only, single and multiple exceptions, stale/missing update, no support items, AI failure, loading) in Present mode and the PDF export.
