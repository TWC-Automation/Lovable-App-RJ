# Make missing source pictures easy to fix in the Builder

## Problem
The "Replace source picture" button only appears inside each draft's Source image panel, which is easy to miss. There is no overview of which pictures are missing.

## What changes
1. **"Missing pictures" box at the top of Step 2** (only shows when something is missing):
   - One row per missing picture, listing the initiatives that use it (e.g. "SHW-01, SHW-02").
   - A large **Upload picture** button on each row (click or drag-and-drop a photo).
   - Once uploaded, the row turns green ("Fixed") and every draft that used that picture is re-linked automatically. No AI re-run, no text changes.
2. **Warning mark on tabs**: each image tab in Step 2 with a missing picture shows a red dot plus "Picture missing".
3. **Publish window**: the existing warning gets a "Fix now" link that closes the window and scrolls to the new box.
4. The existing button inside each draft stays.

## Technical details
- New `MissingSourcePicturesPanel.tsx` in `src/components/intake/`, rendered in `initiative-builder.tsx` above the tabs. It reuses the existing missing-path check (`signedIntakeUrl`) and `replaceSourcePath` service.
- New pure helper `groupMissingSources(records, missingPaths)` in `src/lib/initiative-drafts.ts` that returns missing path → draft titles/ids, with unit tests.
- After a replace, the missing-path set is re-checked so the box, tabs, and publish warning all update.
- Admin-only, same as the rest of the Builder. No database changes.
