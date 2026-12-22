# Speed up PDF export

The export (top-menu Export, Lock & Advance, and archived-quarter review all use the same code) currently takes a long time because it does a lot of avoidable work once per slide. Four fixes, in order of expected impact.

## 1. Stop refetching KPI chart images for every slide

Today each initiative slide, as it renders offscreen, makes a database call for its KPI image record, then a second call to mint a signed link, then downloads the image file — and the image capture step is configured with cache-busting, so the browser cannot reuse anything. With ~40 slides that is ~120 sequential network round trips.

Fix: before rendering any slides, load all KPI image records in one query, mint the signed links in one batch, download each unique image once, and hold them in memory as inline data. Slides read from that pre-loaded set during export, and cache-busting is turned off.

## 2. Prepare the font/CSS embedding once instead of per slide

The capture library inlines the site's web fonts and stylesheets into every single slide capture. That work is identical for all slides. Fix: compute the embedded font CSS one time and hand it to each capture, skipping the repeated scan.

## 3. Use JPEG instead of PNG for the page images

Each slide is currently captured as a PNG and then re-compressed by the PDF library, which is the slowest possible combination and also produces a large file. Fix: capture as high-quality JPEG (quality ~0.92) and place that in the PDF. Visually equivalent for these slides, meaningfully faster, and a smaller download. Slide dimensions stay 1920x1080.

## 4. Render a few slides at a time

Slides are rendered strictly one after another with fixed waits for the browser to settle. Fix: use a small pool (3 slides concurrently) of offscreen containers, keep results in slide order, and drop one of the two redundant settle-waits. Progress reporting continues to count completed slides.

## Expected outcome

Combined, this should cut export time substantially (the network round trips and PNG encoding are the bulk of it) with no change to how the slides look. Exact speedup depends on how many initiatives have chart images.

## Verification

- Export from the top menu and confirm the PDF has the same slides, in the same order, with charts present and correct.
- Export an archived quarter from the archive review dialog and confirm the same.
- Confirm the Lock & Advance flow still locks before exporting and reports progress.
- Compare before/after timing and file size, and report both.

## Technical notes

- `src/lib/exportSlidesPdf.ts`: pre-fetch pass for KPI images, `getFontEmbedCSS` computed once and passed as `fontEmbedCSS` with `skipFonts`, `cacheBust: false`, `toJpeg`/`toCanvas` + `addImage(..., "JPEG", ...)`, and a bounded concurrency pool over per-slide hosts.
- Add an export-time image cache (slug + kpiId -> data URL) supplied to slide rendering via a lightweight context/prop so `useKpiImage` short-circuits instead of hitting the network. Live app behaviour is unchanged.
- No database, RLS, or storage changes.
