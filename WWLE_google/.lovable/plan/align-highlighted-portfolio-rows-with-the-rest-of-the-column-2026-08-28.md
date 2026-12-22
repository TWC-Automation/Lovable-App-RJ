# Align highlighted portfolio rows with the rest of the column

## Problem

On the pillar summary slides, a highlighted (flagged) initiative row in the left
Initiative Portfolio column adds a thick left accent border plus extra left
padding. That pushes its status icon, code badge, and title to the right, so
highlighted rows no longer line up with the non-highlighted rows above and below.
The slightly larger status icon on highlighted rows adds to the misalignment.

## Change

In `src/components/slide/SectionSummarySlide.tsx`, left-column rows only:

- Move the accent rail outside the row's content box so it sits to the left of
  the shared alignment line: give every row the same horizontal padding, and
  render the highlighted row's tinted background and accent bar with a negative
  left offset (equal to the rail width plus padding) instead of `borderLeft` +
  extra `paddingLeft`.
- Result: icons, code badges, and titles share one left edge for every row,
  highlighted or not, and the highlight line reads as a marker in the margin.
- Use the same status-icon size for highlighted and non-highlighted rows so the
  first column width is constant.
- Keep the tint color, accent color, rounded right corners, bold title, method
  count, and every data binding exactly as they are.

## Out of scope

Right column (Areas Requiring Attention) cards, header, footer, status totals,
grouping, ordering, and all data/status logic stay unchanged.
