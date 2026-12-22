# Make the pillar scorecard fill the slide

The scorecard page currently stops around half the slide height and the text is far smaller than it needs to be. The page should grow its type until the two columns reach just above the footer bar.

## What's causing it

The shared fit-to-slide logic tries a fixed ladder of font sizes (34, 32, ... 16px) and, if the smallest still overflows, applies a proportional CSS shrink on top. Two consequences on this slide:

- The proportional shrink is computed from one measurement. Once applied, the columns get narrower in layout terms, text re-wraps onto fewer lines, and the content ends up much shorter than the space it was fitted to — the white space and tiny type in the screenshot.
- Row spacing, badge/icon sizes, and section-heading sizes on the scorecard are fixed pixel values, so shrinking the body font doesn't shrink the rows proportionally. The measurement loop keeps stepping the font down while the vertical padding stays put.

## What to change

1. Fit by measured font size, not by a coarse ladder plus transform
   - Replace the ladder-then-shrink behaviour with a search that converges on the largest font size that fits, to sub-pixel precision, between a floor and the slide's ceiling.
   - Grow as well as shrink: if the content fits with room left, keep increasing until it stops fitting, then back off one step. This is what makes the page reach the bottom instead of settling early.
   - Drop the CSS `transform` shrink path for the summary slide so measurements always reflect real reflowed layout. Keep the existing behaviour available for the initiative slides so nothing regresses there.

2. Make scorecard spacing scale with the font
   - Convert row padding, group gaps, list spacing, and heading sizes on the scorecard from fixed px to `em`-relative values so the whole block scales as one unit and the fit search converges cleanly.
   - Status icon sizes on both columns derive from the fitted font size instead of hard-coded 16/18/22 px.

3. Use the full height budget
   - Reduce the reserved bottom gutter for this slide so the last row sits just above the footer bar.
   - Let the two columns stretch to the available height so the shorter right column doesn't cap the shared block height.

## Technical notes

- `src/hooks/useFitScale.ts`: add a continuous fit mode (binary search on font size, grow-and-shrink, transform disabled) selected by an option; existing callers keep current behaviour unless they opt in.
- `src/components/slide/SectionSummarySlide.tsx`: opt into the continuous mode, raise the ceiling, switch fixed spacing/icon sizes to font-relative values, and stretch the grid to the measured available height.
- `src/hooks/__tests__` / `src/lib/__tests__`: add coverage for the fit search (fits-with-room grows, overflow shrinks, converges within tolerance).
- Verify in the browser at both a dense pillar (Our Customers) and a sparse one, plus a PDF export, to confirm no clipping.
