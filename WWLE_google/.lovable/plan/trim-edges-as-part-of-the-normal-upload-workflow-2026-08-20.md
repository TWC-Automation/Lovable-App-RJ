# Trim edges as part of the normal upload workflow

Border trimming currently happens silently during crop, plus a bulk admin-only action. Move it into the editing workflow so the person uploading sees exactly what will be saved and decides whether to trim.

## New crop dialog flow

1. Drop, paste, or pick an image (unchanged) — crop dialog opens.
2. Crop the 16:9 box, set max output width (unchanged).
3. New **Preview** step: pressing "Preview" renders the exact image that would be saved and shows it side by side with:
   - a **Trim edges** toggle (on by default) that removes white padding and leftover chart-frame hairlines,
   - the resulting pixel dimensions for the trimmed and untrimmed versions,
   - a "Back to crop" button to re-adjust.
4. "Save image" uploads exactly what the preview shows — trimmed only if the toggle is on.

No auto-trim happens behind the user's back anymore; the toggle default keeps the common case one click.

## Existing images

Any owner can re-open an initiative's KPI image and re-upload / re-crop to get the trim, so the bulk admin action is no longer the only path. The Site Admin "Clean chart borders" button stays as a one-time convenience for the images already in the system (it is harmless and idempotent). Say the word if you'd rather remove it entirely.

## Technical detail

- `src/components/kpi/CropDialog.tsx`: add `step` state (`crop` | `preview`), `trimEdges` boolean, and a rendered preview canvas/data URL. Split the current `renderCrop` into "render crop" and "optionally trim" so trimming is applied only when the toggle is on. Save uses the already-rendered preview blob.
- `src/lib/imageTrim.ts`: unchanged logic; expose the untrimmed render path by removing the built-in `trimCanvas` call from the crop render and calling `trimCanvas` from the dialog instead.
- `src/components/kpi/KpiImageEditor.tsx`: no behavioural change; still passes the confirmed blob to upload.
- `src/components/slide/KpiChart.tsx`: keep the small render-time edge clip as-is.
- Tests: `src/lib/__tests__/imageTrim.test.ts` stays valid; no new logic to test beyond existing pure helpers.
