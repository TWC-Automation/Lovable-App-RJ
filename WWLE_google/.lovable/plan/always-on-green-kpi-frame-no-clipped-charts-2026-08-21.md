# Always-on green KPI frame, no clipped charts

## What's happening

Two things combine to cut the left edge of the stylized chart:

1. `KpiChart` clips 4px (slide) / 6px (zoom) off every edge with a CSS `clip-path` inset — a leftover safety net from the old "chopped border" fix. Now that trimming happens on upload, that inset just eats real content, which is why "Remaining Contracts Created" and the axis arrow lose their left side.
2. The image fills the full width of its column with no inset padding, so anything the clip removes sits right on top of chart content.

The green frame is currently only a hover/focus ring on the expand button in `InitiativeSlide.tsx`, so it disappears when not hovered and is absent entirely in the export/present path where the chart isn't clickable.

## Fix

1. Remove the `clip-path` edge clip from `KpiChart` so nothing is ever shaved off the image.
2. Give every KPI chart a permanent thin green (WPA green) rounded frame with a small inner padding, applied in one place so it looks identical on the slide, in presenter view, in the zoom overlay and in the PDF export.
3. Fit the image inside that frame with `object-contain` and a max height, so both AI-stylized charts and raw uploads letterbox within the border instead of overflowing or being cropped.
4. Keep the hover affordance: on hover/focus the frame thickens/brightens slightly and the expand icon appears, but the border itself is always visible.

## Technical detail

- `src/components/slide/KpiChart.tsx`: drop `clipPath`, wrap both branches (image and SVG) in a bordered, padded container; image gets `h-full w-full object-contain`.
- `src/components/slide/InitiativeSlide.tsx`: the button keeps `group`/expand icon but the ring becomes a hover accent, not the only border.
- `src/components/slide/KpiZoomOverlay.tsx`: same frame at zoom scale (no border if it distracts at full screen — confirm below).
- Verify with a headless screenshot of `improvement-comm-nva-reduction` on the slide, the zoom overlay, and one exported PDF page.

## One question

Should the green frame also appear in the full-screen zoom overlay and the exported PDF, or only on the on-screen slide? Default in this plan: everywhere, for consistency.
