# Export: published template and source images

## What users will see
Two new items in the **Export** menu, for every signed-in user and admin:

- **Published template (PDF)** – the original template, in the same pillar/sub-category PDF layout as the Builder download, showing exactly what an admin last published from the Builder (Methods, Next Actions, Background, Goal, Pillar KPI picture, blank sign-offs).
- **Published source images (PDF)** – one PDF with every source picture (the photos/scans) behind the published initiatives, one per page, grouped by pillar and sub-category with a small caption (pillar, initiative codes, file page).

If nothing has been published yet, both items show greyed out with "Nothing published yet."

Both files reflect the moment of publishing. Later edits to drafts in the Builder do not change them until an admin publishes again. Each republish replaces them with the newest version. Edits people make on live initiatives during the quarter also don't change them; this is the "original" copy.

## How it works
1. **Snapshot on publish:** when an admin clicks Publish in the Builder, the app also saves a frozen copy of the published drafts (text and the list of source and KPI pictures) for that year.
2. **Pictures kept:** pictures in a published copy are protected, so removing or replacing them in the Builder later doesn't delete them (same protection used for quarter charts).
3. **Download:** the Export menu reads that frozen copy and builds the PDFs in the browser, reusing the existing template PDF builder. Source pictures are fetched through short-lived secure links issued only to signed-in users with access.

## Note on years already published
The existing 2027 publish happened before this feature, so no frozen copy exists. Option: on first rollout, build one from the current drafts marked published. Five source pictures were already deleted earlier; those pages would show "Source picture no longer available."

## Technical details
- Migration: `published_template_snapshots` (target_year PK, published_at, published_by, drafts jsonb, source_paths text[], kpi_paths text[]). GRANT SELECT to authenticated, ALL to service_role; RLS SELECT for users with an app role (same check as initiatives), no client writes.
- `publishDraftYear` upserts the snapshot server-side after a successful publish (only drafts actually published, skipped ones excluded).
- New server fn `getPublishedExportBundle` (authenticated-access check, then admin client inside handler) returns snapshot + signed URLs (60s) for intake-bucket paths.
- Builder deletion cleanup skips paths referenced in any snapshot.
- New `src/lib/template-sheet/export-source-images-pdf.ts` (jsPDF, images via canvas to JPEG, fit to landscape page, missing-image placeholder page).
- `AppHeader.tsx`: two menu items + busy state; service call goes through `src/lib/template-sheet/published.ts`.
- Tests: snapshot → sheets mapping; source-image ordering/grouping; deletion guard keeps snapshot paths.
- README updated.
