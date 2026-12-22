# Zoomable slide sections in presenter mode

Extend the existing KPI zoom behavior to the other content blocks on an initiative slide, so a presenter can enlarge any block full screen during a review.

## Zoomable blocks

1. Background + Goal Statement (together, one zoom target)
2. Methods
3. Next Actions
4. Current Results

## Interaction

- Hovering a zoomable block shows the same small expand icon used on the KPI chart, in the block's top-right corner. Clicking anywhere on the block zooms it.
- The overlay matches the KPI zoom look: dark full-screen backdrop, "Close (Esc)" button top-right, initiative title in green above the section title.
- Esc or clicking the backdrop closes. While an overlay is open, arrow keys / space do not change slides (same guard already used for KPI zoom).
- Keyboard shortcuts in presenter view: `1` Background + Goal, `2` Methods, `3` Next Actions, `4` Current Results. `Z` keeps opening the KPI zoom as today.
- Blocks with no content are not zoomable and show no hover affordance.
- Zoom is presenter-only: the PDF export and the in-editor slide preview render exactly as they do now (no hover icons, no overlays).

## Content in the overlay

The zoomed view re-renders the same markup at a much larger type size (tables keep their columns, status icons, red "delayed" timing, and row numbers; Current Results keeps its bullets and sub-bullets), scaled down automatically if a long table would exceed the screen height.

## Technical notes

- New `src/components/slide/SectionZoomOverlay.tsx`: portal overlay modeled on `KpiZoomOverlay.tsx`, taking a title, an initiative title, and children.
- New shared render helpers extracted from `InitiativeSlide.tsx` (methods table, next-actions table, current-results list, background/goal text) so both the slide and the overlay render identical content from one source.
- `InitiativeSlide.tsx` gains an optional `onExpandSection?: (id: SectionZoomId) => void` prop, alongside existing `onExpandKpi`. When absent (export, editor preview) the blocks render as plain, non-interactive content.
- `src/routes/_authenticated/present.tsx` holds `zoomedSection` state, renders the overlay, resets it on slide change, and adds the `1`–`4` key handlers next to the existing `z` handler.
- Overlay content uses `useFitScale`-style downscaling to guarantee nothing is cut off.
- No data, schema, or business-logic changes.
