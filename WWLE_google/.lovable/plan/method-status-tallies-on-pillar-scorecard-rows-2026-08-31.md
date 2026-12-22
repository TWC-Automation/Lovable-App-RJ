# Method-status tallies on pillar scorecard rows

Replace the generic right-side "2 METHODS" / "1 METHOD" label on highlighted portfolio rows with per-status tallies that name the method status.

## What changes

For each initiative row that has flagged methods, the right side shows one line per non-zero method status:

```text
△  2 METHODS AT RISK
✕  1 METHOD STOPPED
```

- At Risk line first, Stopped second; stacked when both exist.
- Counts computed from the existing method-level status data — nothing hardcoded.
- "METHOD" for a count of 1, "METHODS" otherwise.
- Uses the existing StatusIcon component (blue triangle / red X), not typed characters.
- Text uses the existing semantic status colors; no pill or badge.
- The group is right-aligned in the same space the old count occupied, each line kept on one line.
- Blank right-side area when an initiative has no At Risk or Stopped methods.
- The initiative-level icon at the far left of the row is unchanged.

## Accessibility

Each line carries a text label (e.g. "2 methods at risk") so meaning does not rely on icon color; the icon itself is marked decorative for the tally so screen readers read the label once.

## Technical notes

- `src/lib/pillarSummary.ts`: extend `flaggedMarkerIndex` to return per-status counts (`atRisk`, `stopped`) alongside the existing pair color, derived from each group's `methods` array. Keep the existing `count` field if other callers use it.
- `src/components/slide/SectionSummarySlide.tsx`: replace the single `{link.count} method…` span with a right-aligned column that maps over the non-zero statuses, rendering `<StatusIcon status={...}/>` plus the wording. Sizing follows the existing `fontSize`-derived icon sizing so the fit-to-slide scaling is unaffected.
- No other rows, cards, spacing, colors, typography, or status logic touched.
- Update `src/lib/__tests__/pillarSummary.test.ts` to cover the new per-status counts.
