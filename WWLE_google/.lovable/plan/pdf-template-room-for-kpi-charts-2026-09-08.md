# PDF template: room for KPI charts

The PDF's green band currently sizes itself to the text, so the Pillar KPIs box is a thin strip with no room to paste a chart. The Excel version reserves a tall row for that. Make the PDF match.

## Changes

- Give the green goal/KPI row a fixed tall height in the PDF (roughly matching the Excel reserved row, about 1/5 of the landscape page), so both the Pillar Goal Statement and Pillar KPIs boxes have open space below their text for charts to be drawn or pasted in.
- Put `Pillar KPIs:` in the upper-left of its box (left-aligned, top-aligned) instead of centered, matching the Pillar Goal Statement label. The pillar name in the row above stays as-is.
- Keep the text at the top of the box so the reserved space stays clear underneath.

## Technical details

In `src/lib/template-sheet/export-pdf.ts`, in `bandTable`:
- Set `minCellHeight` (≈95pt) on the goal/KPI body row's cell styles so the row is reserved regardless of text length.
- Change the KPI cell `halign` from `center` to `left` and keep `valign: "top"` for both cells.
- No changes to the Excel exporter, the sheet builder, or any data model.
