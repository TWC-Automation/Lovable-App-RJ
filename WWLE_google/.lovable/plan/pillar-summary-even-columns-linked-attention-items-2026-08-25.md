# Pillar Summary: Even Columns + Linked Attention Items

## What changes

1. **Split the page in half.** The body grid becomes two equal columns (`1fr 1fr`) instead of 75/25, so Initiative Portfolio and Areas Requiring Attention are the same width. Column gap and the fit-to-scale behavior stay as they are, so the slide still auto-shrinks to fit 1920x1080.

2. **Visually link the two columns.** Every initiative that has at least one flagged (blue triangle / red X) method gets a shared reference marker used on both sides:
   - Left: a small square badge with the marker letter (A, B, C...) sits at the end of the initiative's title line, followed by a light note such as `2 flagged methods`.
   - Right: the same badge appears before the initiative's name at the top of its flagged-methods block.
   - Markers are assigned in the same exception-first order the right column already uses, so A is the most urgent group.
   - Initiatives with no flagged methods show no badge and remain exactly as they render today.

3. Each flagged method row keeps its status icon and verbatim text; no wording or filtering changes.

## Technical notes

- `src/lib/pillarSummary.ts`: `collectFlaggedMethods` gains a `marker` field per group (A, B, C... by index; AA+ if ever more than 26). Export a small helper to look up a marker by initiative id for the left column, plus each group's method count.
- `src/components/slide/SectionSummarySlide.tsx`: change `gridTemplateColumns` to `1fr 1fr`; add a `LinkBadge` inline component (square, WPA-green border, black bold letter) rendered in both columns; add the flagged-count note on linked portfolio rows.
- `src/lib/__tests__/pillarSummary.test.ts`: extend existing tests to assert marker assignment order and that unflagged initiatives get no marker.
- No AI, data model, or export changes — `exportSlidesPdf.ts` renders the same component, so the PDF picks this up automatically.
- README pillar-summary section updated to describe the marker linkage.
