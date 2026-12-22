# Fix: broken and clipped slides in the PDF export

## What the attached page shows

The "Our People / Leadership #3" page in the exported PDF was captured before the
slide finished rendering: the text fell back to a serif font, the category pill
lost its green background, the status icons are missing, and the right column
(Overall/Leader, Next Actions, Current Results) is two empty boxes. The KPI image
itself came through, so the data is fine — the snapshot was just taken too early.
That same early-capture behaviour also explains the pages where the last table rows
sit under the black footer: the auto-fit hook reports "settled", the KPI image then
finishes loading, content grows, and the capture happens before the next fit pass.

Both symptoms come from the export pipeline, not the slide design, so no visual
changes are planned.

## Fixes

1. Capture one slide at a time. Three slides currently render *and* encode in
   parallel in the same document; each capture clones the DOM and reads computed
   styles while the other lanes are mutating it, which is what produces an
   unstyled snapshot. Keep the parallel rendering/preloading, but put the image
   encoding behind a single-at-a-time gate.
2. Wait for a genuinely stable slide before capturing:
   - fonts loaded (already done) plus a check that the slide's own text is using
     the expected font family,
   - images decoded (`img.decode()`, not just `complete`),
   - the auto-fit state reported as settled across several consecutive frames
     rather than a single frame.
3. Verify the result before accepting it: measure the body's bottom edge against
   the footer's top edge; if content still overlaps, force one more density step
   down and re-measure instead of exporting a clipped page.
4. Drop `StrictMode` from the offscreen export roots so each slide mounts once and
   the fit loop doesn't restart mid-measurement.
5. Re-measure on image resize is already wired; make the fit hook clear `settled`
   when the observed height changes so step 2's stability check can see it.

## Verification

Run an export of the full deck and inspect the resulting pages, including the
Leadership #3 page and the dense Methods pages, confirming correct fonts/colors
and no rows behind the footer.

## Technical notes

- `src/lib/exportSlidesPdf.ts`: add a capture mutex around `toJpeg`, replace
  `waitForImages` with a decode-aware version, extend `waitForFit` to require N
  consecutive settled frames, add a post-fit overlap assertion, remove
  `StrictMode`.
- `src/hooks/useFitScale.ts`: reset `settled` when the measured layout height
  changes after settling, and expose the measured overflow so the exporter can
  assert on it via a `data-` attribute.
