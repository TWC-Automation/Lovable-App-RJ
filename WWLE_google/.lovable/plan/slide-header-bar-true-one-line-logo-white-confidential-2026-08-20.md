# Slide header bar: true one-line logo + white "Confidential"

The green header bar currently uses the reverse *horizontal* logo, which is still a two-line (stacked-ish) lockup at ratio 6.2, forcing a 56px bar. The uploaded white logo is a single-line lockup (565 x 45, ratio ~12.6), so the bar can be noticeably shorter.

## Changes

1. **Add the uploaded logo as a CDN asset** (`src/assets/wpa-oneline-white.png.asset.json`) via the assets CLI — no binary committed to the repo.
2. **`src/components/brand/BrandLogo.tsx`** — add a `oneline-reverse` variant mapped to the new asset with ratio `12.6`.
3. **`src/components/slide/SlideChrome.tsx`**
   - `SlideHeaderBar` uses `variant="oneline-reverse"` at `height={18}`.
   - Reduce `HEADER_BAR_HEIGHT` from `56` to `36` (logo 18px + ~9px padding top/bottom).
   - Change the "CONFIDENTIAL" label color from `rgba(0,0,0,0.65)` to white (`#FFFFFF`), keeping the bold uppercase tracking; drop font size slightly to 15px so it sits cleanly in the shorter bar.

Because `HEADER_BAR_HEIGHT` is the shared constant every slide type reads for its top offset, all slides (cover, divider, section summary, initiative) reclaim the ~20px automatically — no per-slide layout edits, and the auto-fit scaler in `useFitScale` will simply have more room.

## Verification

Render the presenter view and confirm: single-line white logo left, white centered CONFIDENTIAL, shorter green bar, no clipped slide content. Then confirm one PDF export page looks identical to the on-screen slide.
