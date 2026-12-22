# Clean KPI chart edges, white pillar pill text

## What's wrong

The broken frame around KPI charts is not a CSS border — it is part of the uploaded image itself. The chart screenshots come out of PowerPoint with a plot-area frame and white padding, and the crop cuts through that frame, leaving stray line fragments along the edges. Confirmed on the live slide: the image element and its wrappers all compute `border-width: 0px`.

## Fix (both layers)

1. Auto-trim on upload/crop
   - After a crop is confirmed (including drag-and-drop and paste), analyze the resulting canvas: find the bounding box of non-white content, then also discard thin (1-3px) hairlines touching the outer edge so a partial frame is not treated as content.
   - Re-encode the trimmed image before upload. Nothing changes in the storage schema or KPI data model.
   - Add an admin-only "Clean up chart edges" action that re-processes existing stored KPI images once (download, trim, re-upload as the same record). Requires confirmation before it writes.

2. Render-time edge clip (safety net)
   - In `KpiChart`, wrap the image in a clipping container that hides ~4px of each edge (scaled for the zoom size), so any remaining fragment on already-stored images disappears on slides, presenter view, and PDF export.
   - Clip only, no scaling change, so chart content stays legible and export capture is unaffected.

## Pillar pill

- In `InitiativeSlide.tsx`, the green category pill currently renders black text (`color: "#000"`). Change to white so it matches the header bar treatment.

## Technical detail

- `src/components/kpi/CropDialog.tsx` / `src/components/kpi/KpiImageEditor.tsx`: trim step on the crop canvas before upload; new pure helper `src/lib/imageTrim.ts` with unit tests for the bounding-box + hairline logic.
- `src/components/slide/KpiChart.tsx`: clipping wrapper for the `img` branch only (SVG-rendered charts are untouched).
- `src/routes/_authenticated/admin/users.tsx` (Site Admin): the one-time re-process action, admin gated, confirmation dialog.
- `src/components/slide/InitiativeSlide.tsx`: pill text color.
- Verify with headless screenshots of an initiative slide before/after, plus one PDF export page.
