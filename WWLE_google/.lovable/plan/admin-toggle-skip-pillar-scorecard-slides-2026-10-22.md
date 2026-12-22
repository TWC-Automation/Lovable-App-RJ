# Admin toggle: skip Pillar Scorecard slides

## What you get
- A new "Presentation settings" card on the Site Admin page with a switch: "Include Pillar Scorecard slides" (on by default).
- Only admins see and can change it. The setting is shared, so it applies to everyone presenting or exporting.
- When off, Present mode and the PDF export skip the scorecard page after each pillar divider; cover, dividers and initiative slides stay as they are. AI summaries are not generated during export when off (faster).

## Technical details
- Migration: `app_settings` table (single row, `include_pillar_scorecards boolean default true`, `updated_at`, `updated_by`). GRANT select to authenticated, update to authenticated, all to service_role; RLS: select for users with app access, update only `has_role(auth.uid(),'admin')`. Seed the single row in the migration.
- `src/lib/app-settings/service.ts`: fetch/update + query options/hook.
- `buildDeckEntries(initiatives, { includeSummaries })` in `src/lib/slide-deck.ts`; `present.tsx` and `exportSlidesPdf.ts` pass the setting (export skips summary fetches when off).
- Switch card in `src/routes/_authenticated/admin/users.tsx`, saves immediately with a toast.
- Tests: deck omits summary entries when `includeSummaries: false`, keeps them by default.
- README note on the setting.
