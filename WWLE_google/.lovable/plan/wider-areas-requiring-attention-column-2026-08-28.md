# Wider Areas Requiring Attention column

## Goal

On the pillar summary slides, give the right-hand "Areas Requiring Attention" column about one third more width, taking that width from the "Initiative Portfolio" column on the left. Total slide width is unchanged.

## Change

`src/components/slide/SectionSummarySlide.tsx` sets the two-column split with a `portfolioWeight` value that varies by how many rows are flagged. Each pair is rebalanced so the right column grows ~33% and the left shrinks by the same amount:

| Flagged rows | Now (left / right) | After |
| --- | --- | --- |
| 0-2 | 1.3 / 0.7 | 1.07 / 0.93 |
| 3-4 | 1.15 / 0.85 | 0.87 / 1.13 |
| 5+ | 1 / 1 | 0.67 / 1.33 |

No other layout, content, or data changes. The existing auto-fit sizing continues to run, so text will re-measure and may land on a slightly different font size now that the columns wrap differently.

## Verification

Open a pillar summary in present mode and confirm the attention column is visibly wider, no text is clipped, and headings still stay on one line.
