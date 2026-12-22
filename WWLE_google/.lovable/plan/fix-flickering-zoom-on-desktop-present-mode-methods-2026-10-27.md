# Fix flickering zoom on desktop (Present mode, Methods)

## Cause
On desktop the zoomed box shrinks content with a scale transform and widens it to compensate. Widening re-wraps the text, which changes the height, which triggers a new scale, which re-wraps again. With long Methods tables (slide 24) this never settles, so text flips between small and large.

## Fix (only `src/components/slide/SectionZoomOverlay.tsx`, desktop path)
- Replace the scale-transform approach with font-size fitting: in one synchronous layout pass, binary-search the largest font size (between ~14px and 30px) where the content height fits the white box, then apply it once.
- Re-fit only when the white box itself resizes (window resize) or the section/initiative changes — no longer observing the content's own height, removing the feedback loop.
- Text stays crisp (real font size, no transform scaling).
- Tablet/phone behavior (fixed size, scrollable) unchanged.

## Verification
- Playwright at 1572x892: open `/present?slide=24`, click Methods, take screenshots over ~2 seconds and confirm font size stays constant and content fits.
- Spot-check another section and a phone viewport.
