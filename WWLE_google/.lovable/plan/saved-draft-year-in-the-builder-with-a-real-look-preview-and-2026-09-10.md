# Saved draft year in the Builder, with a real-look preview and one final publish

Today the Builder keeps drafts only in the current browser tab and publishes each ready draft on its own. This changes it into a saved, shared draft of next year that admins build up over time, review in the real site look, and then launch in one step — replacing the current year, with the old year kept and restorable.

## How it will work

1. **Saved automatically.** Every image you read and every correction you type is saved to the backend as you go. Close the tab, come back tomorrow, or hand it to another admin — the draft is there. All admins see and build the same draft of next year.
2. **A header strip** at the top of the Builder shows: the draft year (defaults to next year, editable), how many initiatives are in the draft, how many still need review, and when it was last saved and by whom.
3. **Review in the real look.** A new "Preview draft year" button opens the draft exactly as the site will show it: the pillar pages, dividers, pillar scorecards and initiative slides, plus a home-page tile view. Nothing about the live site changes.
4. **Publish whenever you want.** A "Publish draft year" button is available at any time — you decide when the new year goes live. A confirmation box explains what will happen and asks you to type the draft year. Initiatives still missing a title or pillar, or with unresolved highlights, are skipped and listed by name so nothing half-read goes live.
5. **On the first publish:** the current initiatives (and their KPI charts) are saved as an archived year first, then the live site is replaced by the published draft and the site moves to Q1 of the new year.
6. **Republish any time.** The draft stays in the Builder after publishing. Add more sheets, correct wording, then click "Republish updates": new initiatives are added, already-published ones are updated in place, and nothing else on the live site is disturbed. Each draft row shows whether it is published, edited since publishing, or not published yet.
7. **Going back.** In Site Admin the archived year appears in the existing list with two actions: "View all data" (opens the full archived pages, same viewer used today) and "Revert to this year", which restores every initiative exactly as it was, including KPI charts. A safety copy of what was live is taken before any revert, as it is today.

Drafts can also be deleted individually. Deleting a draft that was already published does not remove the live initiative — that is done from the initiative itself.


## Technical details

**Storage.** New table `public.initiative_drafts`: `id uuid pk`, `target_year int not null`, `payload jsonb not null` (the existing `IntakeDraft` shape), `source_paths text[]`, `published_slug text` (null until published), `published_at timestamptz`, `created_by uuid`, `updated_by uuid`, `created_at`, `updated_at` (via existing `update_updated_at_column` trigger). RLS: SELECT/INSERT/UPDATE/DELETE `TO authenticated USING has_role(auth.uid(),'admin')`; GRANTs for `authenticated` and `service_role`, no `anon`. A one-row marker `public.draft_year_publishes` (`target_year int pk`, `first_published_at`, `archive_lock_id uuid`) records that the year has been launched once, so republishing does not re-archive or re-advance the quarter.

**Server functions** in `src/lib/initiative-drafts.functions.ts`, all `requireSupabaseAuth` + admin check:
- `listDrafts()` → rows for the active target year, including publish state.
- `upsertDraft({ id, targetYear, payload, sourcePaths })` — called from a debounced (≈800 ms) autosave in the Builder.
- `deleteDraft({ id })`.
- `publishDraftYear({ targetYear, confirmYear })` — admin check; filters drafts with the shared `readyToPublish` rule and returns the skipped titles rather than failing. First publish of the year: snapshot live `initiatives` + `initiative_kpi_images` into `quarter_locks` reusing the snapshot shape from `lockQuarter.functions.ts`, delete live initiatives and their KPI image rows, set `app_state` to `{ quarter: 1, year: targetYear }`, and record the row in `draft_year_publishes`. Subsequent calls skip archive/replace/advance entirely and instead upsert: drafts with a `published_slug` update that initiative row in place (leaving `current_results` and KPI images alone), drafts without one are inserted using the slug/sort logic factored out of `create.functions.ts`. Pillar goal/KPI text written through the existing `savePillarInfo` path each time. Every published draft gets `published_slug`/`published_at` stamped; draft rows are kept, not deleted. Runs as the caller under RLS.

**Client.** `src/routes/_authenticated/admin/initiative-builder.tsx` swaps `sessionStorage` for TanStack Query against `listDrafts` plus a debounced `upsertDraft` mutation with a "Saved / Saving…" indicator; `sessionStorage` fallback removed. The publish button reads "Publish draft year" before the first publish and "Republish updates" after, with counts of new / changed / skipped drafts; `IntakeDraftCard` gains a small state badge (Not published / Published / Edited since publish, derived by comparing `updated_at` to `published_at`). New `src/lib/initiativeIntake.ts` helper `draftsToInitiatives(drafts): Initiative[]` maps drafts to the `Initiative` model for preview. New `src/components/intake/DraftPreviewDialog.tsx` modelled on `ArchiveReviewDialog.tsx` (dividers, `SectionSummarySlide`, `InitiativeSlide`, `ScaledSlide`, KPI zoom) with a tile/slide toggle. New `src/components/intake/PublishDraftYearDialog.tsx` for the typed-year confirmation, modelled on `RevertQuarterDialog.tsx`, listing what will be added, updated and skipped.


**Site Admin.** `src/routes/_authenticated/admin/users.tsx`: label rows locked by a draft publish as the prior year, and add an explicit "View all data" action beside the existing "Revert to this quarter" (the archive viewer and revert server fns already exist — no new backend needed there).

**Tests.** `src/lib/__tests__/`: `draftsToInitiatives` mapping, the ready/skipped split for publishing, first-publish vs republish branching, and slug uniquifying across a full-year publish. Existing intake tests updated for the replaced per-draft publish path. README section on the saved draft year, publishing, republishing and revert.

## Approval needed before I run it

The `initiative_drafts` / `draft_year_publishes` tables plus RLS and GRANTs are schema changes — I will show the SQL and wait for your go-ahead before applying it. No existing data is touched by the migration itself.

