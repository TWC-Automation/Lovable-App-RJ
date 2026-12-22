# Slightly Shorter Chart Space in the PDF Template

Reduce the reserved open space in the Pillar Goal Statement / Pillar KPIs row of the downloadable PDF template from 70pt to 65pt.

## Change

- `src/lib/template-sheet/export-pdf.ts`: in the goal/KPI body row, change `minCellHeight: 70` to `minCellHeight: 65` on both cells (goal statement and KPIs).

Everything else stays the same: labels remain top-left aligned, column widths, colors, and the per-sub-category page split are untouched. Excel export is unaffected.

## Verification

Run the template-sheet tests and typecheck.
