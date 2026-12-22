# Missing photos in the "Published source images" export

## What's happening (checked against the saved data)
- The 2027 publish (Nov 7, 03:52 UTC) uses 8 source photos.
- 3 of them still exist. The other 5 were deleted earlier, back when clicking the X in step 1 deleted the file for good. That bug is fixed now, but those 5 files are gone.
- Uploading the photos again added new files, but the 5 drafts still point at the old, deleted photos. The publish copied those old links, so the export can't find those pages.

## Fix for your data (no code needed)
1. In the Builder, open each draft that shows "Source picture missing" and click **Replace source picture**. Pick the original photo. This connects the draft to the new upload.
2. Publish again. The export takes the newest publish, so all 8 photos will show.

## Small app improvements (if you approve)
- **In the export:** add a page that says "Source photo missing" with the pillar and initiative titles, instead of quietly skipping it. Then you can tell which photo is missing.
- **In the Builder, before publishing:** warn "5 drafts have a missing source picture" and list them, so you can fix them first. You can still publish anyway.
- Add tests for both.

## Technical details
- `published-export.functions.ts`: return the paths that fail to sign; the source-image PDF builder draws a placeholder page for each one.
- Publish confirmation dialog: check each draft's `source_paths` against storage (signed-URL attempt) and show the missing count.
