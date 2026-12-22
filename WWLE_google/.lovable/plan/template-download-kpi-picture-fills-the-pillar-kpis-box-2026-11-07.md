# Template download: KPI picture fills the Pillar KPIs box

## What changes
In the PDF and Excel template downloads, when a Pillar KPI picture exists:
- Remove the words "Pillar KPIs:" from the box, so the picture starts at the top.
- Size the box to the picture's height (plus a thin border gap), so there is no empty space below it.

When there is no picture, the box keeps the "Pillar KPIs:" label and its current blank space for hand-drawn charts.

## Technical details
- `export-pdf.ts`: KPI cell content is `""` when `sheet.kpiImage` exists. Before building the table, compute the image height scaled to the cell width (402pt minus padding) and set `minCellHeight` to that height + padding (at least the Goal cell's 65pt). In `didDrawCell`, draw the image at `cell.y + pad` instead of below a text line.
- `export-xlsx.ts`: cell value `""` when an image exists; anchor image at `row: 1.05`; set row 2 height from the scaled image height (pixels → points × 0.75) plus a small gap instead of a fixed 160.
- Add a test on the PDF row-height helper (e.g. a 2:1 image gives a box about half the cell width tall).
