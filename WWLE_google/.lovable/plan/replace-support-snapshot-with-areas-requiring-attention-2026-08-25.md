# Replace Support Snapshot with "Areas Requiring Attention"

On each pillar summary slide, the narrow right column stops being an AI-written Support Snapshot and becomes a deterministic list of flagged Methods rows, grouped by initiative. The left "Initiative Portfolio" column stays exactly as it is today.

## What the new column shows

- Title: **Areas Requiring Attention**
- Grouped by initiative (initiative code + title as the group heading), in the same exception-first order used by the left column.
- Under each initiative, one line per Methods row whose status is At Risk (blue triangle) or Stopped (red X):
  - the row's status icon
  - the row description, verbatim from stored text, truncated with an ellipsis if very long
  - the row's timing, shown in red when the row is flagged as delayed
- Only Methods rows count. Next Actions are not included.
- Initiatives with no flagged methods are omitted from this column.
- Empty state when a pillar has no flagged methods: "No methods currently flagged at risk or stopped."

No AI is involved in this column, so it renders identically in Present mode, on first paint, and in the PDF export.

## Technical notes

- `src/lib/pillarSummary.ts`: add a pure helper (e.g. `collectFlaggedMethods`) returning, per initiative in exception-first order, its `MethodRow`s filtered to `status === "at_risk" | "stopped"`, with description passed through `stripRichText` + word-limit truncation. Unit tests cover filtering, ordering, empty pillars, and truncation.
- `src/components/slide/SectionSummarySlide.tsx`: replace the Support Snapshot block with the new list. Keep the 75/25 grid, `useFitScale` shrink-to-fit behaviour, header band, counts, and footer unchanged. The fit-scale cache key gains the flagged-row count so long lists re-measure.
- `src/lib/pillar-summary-prompt.ts` / `src/routes/api/pillar-summary.ts`: `supportSnapshot` is no longer rendered. Drop it from the prompt and schema so the AI call stays lean; the per-initiative narrative fields the left column uses (headline, progress, attention, ask) are untouched.
- `src/lib/pillarSummary.service.ts` and `src/lib/exportSlidesPdf.ts` need no behavioural change beyond the type update.
- README's pillar-summary section updated to describe the new column.

## Verification

- Run the existing test suite plus the new helper tests.
- Check a pillar with flagged methods and one without in Present mode at 1920x1080, confirming nothing overflows the slide.
