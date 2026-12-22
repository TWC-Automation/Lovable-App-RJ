# Side-by-side sections in Present mode zoom

## What you'll see
- When any section is enlarged (KPI chart, Background & Goal, Methods, Next Actions, Current Results), a row of buttons appears at the top: **"Add side by side:"** followed by the other sections that have content.
- Clicking one shows it next to the current section, each taking half the screen, each with its own heading.
- Each half gets an **X** to remove it, returning to a single section. Clicking a different button swaps the second section.
- Limit: two sections at once (keeps text readable on a projector).
- Text in each half still auto-sizes to fit (computer) or scrolls (tablet/phone). On phones the two sections stack top/bottom instead of side by side.
- Esc still closes everything; moving to another slide resets the zoom.

## Technical details
- Replace the separate KPI and section overlays in `present.tsx` with one `ZoomOverlay` that takes `panes: ZoomPaneId[]` (`"kpi" | SectionZoomId`), max 2.
- Extract the fit-to-size logic from `SectionZoomOverlay.tsx` into a `ZoomPane` component so each pane fits independently (same one-pass binary search, re-fit only on box resize — no flicker regression).
- KPI pane reuses the existing KPI image rendering (object-contain, green border); for multi-KPI initiatives it uses the clicked KPI (default first).
- Picker only lists sections with content (`hasSectionContent`, plus KPI if one exists).
- Add a small unit test for the pane-list rules (add/swap/remove, max 2, no duplicates).
- `ArchiveReviewDialog` KPI zoom is left unchanged.
