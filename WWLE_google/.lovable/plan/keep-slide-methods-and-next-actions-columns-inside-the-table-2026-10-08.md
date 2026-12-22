# Keep slide Methods and Next Actions columns inside the table

## What changes (slides: preview, presenter, zoom view, PDF export)

If someone types a long run of letters with no spaces in Description or Owner, the text now wraps onto the next line inside its cell. The Owner, Timing and Status columns stay inside the table on every slide, including the zoomed view and the PDF.

- Description keeps most of the width and wraps long unbroken text.
- Owner gets a fixed width (about the width of a typical name) and wraps names or long strings onto extra lines rather than stretching.
- Timing and Status keep their current look.

Nothing changes on the edit page or in the saved data.

## Technical notes

- `src/components/slide/slideSections.tsx`, `RowTable` (used by both tables):
  - Add `table-fixed` to the `<table>` and give the header cells fixed widths in `em` so they scale with the slide's fitted font size: `#` ~2em, Owner ~7em, Timing ~6.5em, Status ~4em; Description takes the rest.
  - Description `<td>` and Owner `<td>`: add `break-words [overflow-wrap:anywhere]`; remove `whitespace-nowrap` and `w-px` from Owner.
  - Timing stays `whitespace-nowrap` (date values are short).
- The PDF export captures the same slide component, so it picks up the fix.
- Check: run the Vitest suite, then in the browser type a long no-space string into Description and Owner on both tables and confirm the slide preview keeps every column inside the table.
