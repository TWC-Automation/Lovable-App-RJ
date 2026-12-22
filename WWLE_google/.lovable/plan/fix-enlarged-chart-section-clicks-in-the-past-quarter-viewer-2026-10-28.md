# Fix enlarged chart/section clicks in the past-quarter viewer

## Cause
The past-quarter viewer is a modal window, which makes the rest of the page ignore clicks. The enlarged KPI/section view is drawn outside that window, so it also ignores clicks — they pass straight through to whatever sits underneath:
- "Close (Esc)" sits on top of the viewer's own X button, so the click closes the whole quarter view.
- The magnifier spot on the enlarged chart sits over "Export PDF", so clicking it downloads the PDF.

## Fix
- Make the enlarged KPI view and enlarged section view always accept clicks themselves (so nothing passes through to the viewer behind them).
- Applies everywhere they're used: past-quarter viewer, Builder draft preview, and Present mode (no change in Present mode behavior).
- Result: Close (Esc), clicking the dark background, and pressing Esc all return to the quarter's slides; clicking the chart does nothing else.

## Technical details
- Add `pointer-events-auto` to the root element of `KpiZoomOverlay` and `SectionZoomOverlay` (Radix modal sets `pointer-events: none` on `body`, which the body-portaled overlays inherit).
- Verify in the browser: open Quarter management → view Q3 → enlarge KPI → click Close (viewer stays open) and click the chart (no download).
