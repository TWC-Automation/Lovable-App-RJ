# Clearer linkage between the two summary columns

Goal: on a pillar summary slide, a reader should instantly see that a block in
"Areas Requiring Attention" is the detail behind a specific initiative row in
"Initiative Portfolio" — the way the yellow/green highlighting in your screenshot
does it manually.

Today the only link is a small A/B/C badge on each side. It works, but it reads
as a footnote rather than a pairing.

## Recommended: shared color-coded pair tokens

Each flagged initiative gets one assigned pair color (a fixed rotation of 6
distinguishable hues, brand-green first, then amber, teal, violet, blue, clay).
That same color is applied on both sides:

Left (Initiative Portfolio row, only for rows that have flagged methods)
- Left rail on the row painted in the pair color (replacing today's black rail)
- Badge (A, B, C…) filled with the pair color, white letter
- Very light tint of the pair color as the row background so the pairing reads
  at presentation distance
- Trailing count stays: "2 flagged methods"

Right (Areas Requiring Attention block)
- Same colored left rail, same filled badge, same light tinted background
- Header line becomes: badge + initiative code + title, i.e. the block is
  visibly the child of the left row
- Small caption under the section heading: "Detail behind the flagged rows at
  left" so the parent/child relation is stated once

Method rows inside a block get a subtle indent + connector tick so they read as
sub-items of the initiative header, not as peer bullets.

```text
INITIATIVE PORTFOLIO                     AREAS REQUIRING ATTENTION
                                         Detail behind the flagged rows at left
▌A  Reduce recordables      [A] 2 flagged   ▌[A] SHW #3 · Reduce recordables
    Progress text…                          ▌  ├ △ Line audits slipping (Q3)
                                            ▌  └ ✕ Vendor training paused
▌B  Ergonomics refresh      [B] 1 flagged   ▌[B] SHW #7 · Ergonomics refresh
    Progress text…                          ▌  └ △ Assessment backlog (Aug 30)
    Cold chain pilot                        (unflagged rows carry no color)
```

Unflagged initiatives stay neutral, so color only ever means "this row has
detail on the right".

## Alternatives, if you'd rather not add color

1. Numbered outline: left rows that have detail are numbered 1, 2, 3 and the
   right blocks are titled "1.1 / 1.2", "2.1" — pure typographic hierarchy, no
   new colors.
2. Ordered mirroring + rules: right blocks are printed in exactly the left row
   order, and a thin hairline runs from the left row's badge to its right block
   header. Cleanest look, but only holds when both columns fit without scaling.

## Technical notes

- `src/lib/pillarSummary.ts`: extend the marker assignment to also return a
  stable `pairColor` index per flagged initiative (deterministic, exception-first
  order — no AI, no stored-data change).
- `src/components/slide/SectionSummarySlide.tsx`: `LinkBadge` takes a color;
  apply rail/tint/badge color on both columns; add the section caption and the
  sub-item indent for method rows.
- Palette added as tokens in `src/styles.css` so light/dark and PDF export use
  the same values.
- Colors are chosen to stay distinct from the four status colors, so a pair
  color is never confused with At Risk / Stopped iconography.
- Tests: extend `src/lib/__tests__/pillarSummary.test.ts` for deterministic pair
  color assignment and wraparound past 6 flagged initiatives.
- No changes to data model, export ordering, or AI narrative logic.
