# Reduce chart space in PDF template header

Shrink the reserved open area in the Pillar Goal Statement / Pillar KPIs row of the downloadable PDF template so the block takes less vertical space.

## Change

In `src/lib/template-sheet/export-pdf.ts`, the goal/KPI body row: change `minCellHeight` from `95` to `70` on both cells (Pillar Goal Statement and Pillar KPIs) so the row stays aligned.

Labels stay top-left aligned; no other layout, Excel export, or test changes needed.
