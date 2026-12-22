# Tighter pillar scorecard header

Applies to all pillar summary slides (shared component), in presenter, export, and preview.

## Changes

1. Rename the small green eyebrow label from "INITIATIVE SCORECARD" to "PILLAR SCORECARD".
2. Move that label onto the same horizontal line as the category pill and quarter on the right, so the top band is a single row: label left, pill + quarter right.
3. Pull the pillar title and the status metrics row (8 Initiatives, Complete, On Track, At Risk, Stopped) up into the vertical space freed by the merged row.
4. Reduce the gap above the body content so the portfolio and attention columns start higher, giving the auto-fit sizing a bit more vertical room (and therefore slightly larger text).

## Technical details

- Only `src/components/slide/SectionSummarySlide.tsx` changes.
- The current top band (`justify-end`, `pt-8`) becomes `justify-between` and holds the eyebrow label as its left child; the label is removed from the title block below.
- Spacing trims: top band `pt-8` -> `pt-5`, title row `mt-4` -> `mt-2`, body wrapper `pt-6` -> `pt-4`.
- No change to the header bar, footer, category pill, quarter, status icons, counts, data, or any status logic. `useFitScale` automatically re-measures and takes advantage of the extra height.
