# Free-form KPI chart cropping

Today the crop box is locked to 16:9, so a photo of a whiteboard/paper chart can't be captured fully — anything taller than 16:9 forces you to cut off axis labels or titles. The slide itself no longer needs 16:9: KPI images are letterboxed inside the green frame with `object-contain`, so any aspect ratio displays without cropping.

## What changes in the crop dialog

Step 1 (Crop) gains an aspect control with four choices:

- **Free** — drag any box, no constraint.
- **Whole image** — one click, selects the entire photo (no cropping at all; just resize).
- **16:9** — current behavior, kept as the default for pasted PowerPoint chart screenshots.
- **4:3** — common for phone photos of paper/whiteboards.

Switching the aspect re-fits the current selection instead of resetting it to the middle of the image. The max-output-width slider and the live `W × H px` readout keep working for any ratio.

Step 2 (Preview) is unchanged: it shows exactly what will be saved, with the "Trim edges" toggle on by default — for a phone photo, trimming removes the surrounding desk/wall whitespace, which is often all the "auto crop" that's needed.

## Slide behavior

No layout change needed. A tall image simply letterboxes inside the green KPI frame with padding on the sides instead of top and bottom. Zoom view (click the chart in Present mode) already scales to fit, so tall charts stay readable.

## Technical detail

- `src/components/kpi/CropDialog.tsx`: replace the constant `ASPECT` with `aspect: number | undefined` state plus a small segmented control. Pass `aspect={aspect}` to `ReactCrop` (undefined = free). On aspect change, recompute the crop with `makeAspectCrop`/`centerCrop` seeded from the existing selection; for "Whole image" set a `{unit: "%", x: 0, y: 0, width: 100, height: 100}` crop. Keep `keepSelection`.
- `renderCropCanvas` already derives output height from the crop, so it needs no change.
- `src/components/slide/KpiChart.tsx` and `KpiZoomOverlay.tsx`: no change (`object-contain` + max-height already handle non-16:9).
- Add a unit test for the aspect-refit helper if it is extracted as a pure function.
