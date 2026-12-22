# Pillar summary: cleaner bullets, stored order, clearer linkage

## 1. Triangle/X as the bullet

In the right-hand "Areas Requiring Attention" blocks, drop the small colored dash that currently sits before each method row. The status icon (blue triangle / red X) becomes the bullet itself, aligned at the start of the line with the description hanging beside it.

## 2. Keep initiatives in stored order

Both columns stop pushing flagged initiatives to the top:

- Left "Initiative Portfolio" lists initiatives in their stored order within each subgroup, so SHW-O #1 stays above SHW-O #2 regardless of status.
- Right column lists flagged initiatives in that same stored order, so the two columns read top-to-bottom in parallel.
- Color shades are still assigned by status (blues for At Risk, reds for Stopped), just walked in stored order instead of exception-first order.

Emphasis for exceptions stays (bigger title, colored rail and tint) — only the reordering goes away.

## 3. Linkage between left and right — no drawn lines

Recommendation: do not draw connector lines. They would be fragile (rows are dynamically rescaled to fit 1080px, so endpoints shift per slide), they add 3-4 crossing diagonals of pure decoration on a dense slide, and thin diagonals soften in the rasterized PDF. Position, not line-work, should carry the link.

Four cheap cues, layered:

1. **Matched order** (section 2 above) — both columns read top-to-bottom in the same sequence, so pair N on the left sits beside pair N on the right.
2. **Shared shade** — each flagged initiative gets its own step of its status color, so two At Risk initiatives get two different blues and the pair is identifiable at a glance. The ramps get tightened to a single hue family stepped only in lightness/saturation (blues for At Risk, reds for Stopped) — the current ramps drift across navy/teal/indigo, which reads as a different *meaning* rather than a different *item*. Max four steps per status; beyond that the ramp repeats.
3. **Shared key** — the initiative code (`SHW-O #1`) appears in both columns, so the pairing is verifiable, not just implied. No extra letter badges needed.
4. **Facing chevrons** — a small caret in the pair color at the right edge of the left row, and a matching caret at the left edge of the right block. Same color, same baseline, pointing at each other: the eye completes the line without any ink in the gutter. The wordy "3 flagged methods at right" shrinks to a compact "3 methods ›".

The status icon (blue triangle / red X) stays the single source of truth for status; shades only carry identity.

If you still want real lines after seeing this, I can add an SVG overlay that re-measures endpoints after the fit pass — it works, it's just more moving parts.



## Technical notes

- `src/lib/pillarSummary.ts`: replace the `sortExceptionFirst` calls inside `groupPillarInitiatives` and `collectFlaggedMethods` with stored-order traversal (keep `sortExceptionFirst` exported if used elsewhere); retune `AT_RISK_COLORS` / `STOPPED_COLORS` to single-hue lightness ramps.
- `src/components/slide/SectionSummarySlide.tsx`: remove the dash tick element, restructure the method row so `StatusIcon` is the bullet, add facing chevrons on both columns, shorten the pointer text.
- `src/lib/__tests__/pillarSummary.test.ts`: update ordering expectations to stored order; keep the shade-assignment and wraparound tests.
- `README.md`: update the pairing/ordering description.
