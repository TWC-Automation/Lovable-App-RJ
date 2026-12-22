# Wider Description column in zoomed Methods / Next Actions on phones

## Change
On phones and tablets (under 1024px), when Methods or Next Actions is enlarged in Present mode, the table is made wider than the screen so the # and Description columns fill the visible width. Owner, Timing and Status sit just off to the right; swipe sideways inside the white box to see them. Desktop is unchanged; Background/Goal and Current Results are unchanged.

## Technical details
- `src/components/slide/SectionZoomOverlay.tsx`: when `isSmall` and section is `methods` or `nextActions`, give the content wrapper `min-width: calc(94vw - 2rem + 17.5em)` (box inner width plus the fixed Owner/Timing/Status widths, ~17.5em at 18px), so Description gets roughly the full visible width. The box already has `overflow-auto`, so horizontal scrolling works.
- Verify with Playwright at 393x852: open a slide, tap Methods, screenshot, scroll the box right, screenshot.
