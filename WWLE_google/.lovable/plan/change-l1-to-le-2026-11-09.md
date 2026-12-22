# Change "L1" to "LE"

## What changes
- Home page heading becomes "TWC WW LE Initiatives Update".
- Browser tab titles and page descriptions/link previews say "LE" instead of "L1".
- Slide PDF export file name becomes "TWC-WW-LE-Update-Q#-YYYY.pdf".
- Text people typed into initiatives is not touched.

## Technical details
- Replace `L1` with `LE` in `src/routes/_authenticated/index.tsx`, `src/routes/__root.tsx`, and `src/lib/exportSlidesPdf.ts` (the only places it appears).
