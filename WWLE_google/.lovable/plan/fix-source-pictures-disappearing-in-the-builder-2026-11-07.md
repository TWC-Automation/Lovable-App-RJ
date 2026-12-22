# Fix: source pictures disappearing in the Builder

## What's wrong
5 of the 8 uploaded pictures behind your current drafts have been deleted from storage, so their "Source image" and Pillar KPI picture can't load. The other 3 still load.

Cause: in step 1, clicking the **X** on an uploaded picture deletes the file permanently, even when drafts already made from that picture still need it. This most likely happened when pictures were cleared from the upload tray after they were analysed.

The 5 deleted files can't be recovered. For those drafts, the picture would need to be uploaded again (the draft text you already reviewed is kept).

## What changes
1. **Stop the deletion:** clicking X on an uploaded picture only removes it from the upload tray. The file is deleted only if no draft uses it.
2. **Clear message instead of a blank box:** when a source picture is missing, the Source image panel and the Pillar KPIs panel show "This source picture is no longer available."
3. **Re-attach a picture:** add a "Replace source picture" button on that message, so you can upload the picture again. It is linked to every draft in that image's tab without re-running the AI or changing any reviewed text.

## Technical details
- Builder route `removeUpload`: skip `deleteIntakeFiles` when any record's `draft.sourcePaths` includes the path. Pure helper `isPathInUse(records, path)` with a unit test.
- `SourceImagePanel` and `KpiSnipSection`: show the missing state when `signedIntakeUrl` returns null.
- Replace: upload via `uploadIntakeFile`, then swap old path → new path in `sourcePaths` (and `pillarKpiSnip.sourcePath`) for all drafts in the group, saved through the existing autosave (`source_paths` column updated). Unit test for the path swap helper.
