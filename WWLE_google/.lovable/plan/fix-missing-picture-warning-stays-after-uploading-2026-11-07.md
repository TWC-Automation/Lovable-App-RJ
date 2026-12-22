# Fix: missing-picture warning stays after uploading

## What is actually happening (confirmed in the database)
Each draft stores its picture link in two places. "Replace picture" only updated one of them; the warning, the tabs, and the publish copy read the other one, which still points at the deleted photos.

- Your earlier replacements (about 03:12–03:19) were saved in the first place, and those photos exist.
- Your 5 uploads just now (04:11–04:12) were stored but not linked to any draft, because the button looked for the old link in the place that had already been changed. That is why nothing changed.

## Fix
1. **Repair the button:** replacing a picture updates both places, and finds the draft no matter which place still has the old link.
2. **One-time repair of the current 2027 drafts:** for each draft whose second link points to a deleted photo, copy over the first link if that photo exists. This fixes the drafts without another upload. Any draft still pointing at a deleted photo afterwards will keep showing in the warning box.
3. **Clean up:** delete the 5 unused photos uploaded at 04:11–04:12, which no draft uses. (Optional; say if you'd rather keep them.)
4. After the repair, publish 2027 again so the export picks up the photos.

## Technical details
- `replaceSourcePath` in `src/lib/initiative-drafts.ts`: match on `r.sourcePaths` or `r.draft.sourcePaths`, and rewrite both, plus `pillarKpiSnip.sourcePath`. Update the unit test so it covers both fields, plus the case where only one field holds the old path.
- Data repair (update on `initiative_drafts`, run only with your approval): set `source_paths = payload->sourcePaths` where every payload path exists in `storage.objects` and at least one `source_paths` entry does not.
- No schema changes.
