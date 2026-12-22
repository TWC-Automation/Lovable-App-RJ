# Keep long unbroken text inside the Methods and Next Actions tables

## What changes (initiative edit page)

When someone types a long run of characters with no spaces in a Description cell, the text wraps onto the next line inside the cell. The Owner, Timing, Status and other columns stay put inside the table, and the Description column keeps its current width.

Nothing changes in the slides, the PDF export or the saved data.

## Technical notes

- `src/routes/_authenticated/initiative.$slug.tsx`:
  - Add `table-fixed` to both the Methods and Next Actions `<table>` elements so the fixed header widths (`w-8`, `w-24`, `w-28`, …) are respected and Description takes only the remaining space.
  - Add `min-w-0` to both Description `<td>` cells, and pass `className="break-words [overflow-wrap:anywhere]"` to their `RichTextField` so unbroken strings wrap.
- Check: the existing vitest suite, plus a browser check in edit mode that types a long string with no spaces into both tables and confirms every column stays inside the table.
