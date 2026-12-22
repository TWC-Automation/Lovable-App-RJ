# Fix date / status overlap in slide tables

## Problem
In the Methods and Next Actions tables on slides, dates like "2026-10-15" run into the status icons. The Timing column is fixed at 6.5em wide including padding, which is narrower than a full date, and the date is set to never wrap, so it spills into the Status column.

## Fix (in `src/components/slide/slideSections.tsx`, shared table)
- Make the Timing column wide enough for a full date: about 8em, with smaller side padding, plus tabular numerals so every date is the same width.
- Make the Status column slightly wider (about 4.5em) and keep the icon centered with padding on both sides.
- Make Owner a bit narrower (about 6.5em) so the Description column keeps roughly its current width.
- Keep the header widths matching so the columns line up.

This applies everywhere these tables appear: slide preview, Present mode, zoom view and PDF export.

## Check
- Screenshot the test initiative slide (Methods and Next Actions, including red "Delayed" dates) in Present mode and in zoom to confirm nothing overlaps.
- Run the existing tests.
