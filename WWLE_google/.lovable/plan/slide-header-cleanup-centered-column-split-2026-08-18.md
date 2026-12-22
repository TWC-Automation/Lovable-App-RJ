# Slide header cleanup + centered column split

## Header

- Remove the WPA logo from the top-left of each initiative slide.
- Move the category pill and the quarter label into that left position, in reading order: category pill first, then quarter label. The right side of the header is left empty.
- The footer logo stays as-is.

## Column split

- Change the body grid from a 7/5 split to an even 6/6 split, so the left column (Background, Goal Statement, Methods) and the right column (KPI + Overall/Leader, Next Actions, Current Results) meet at the slide's midpoint and the KPI block starts at the top right.

## Technical notes

- `src/components/slide/InitiativeSlide.tsx` only: drop the `BrandLogo` import usage in the header, restructure that flex row to left-align the pill and quarter, and change `col-span-7` / `col-span-5` to `col-span-6` each.
- Auto-fit (`useFitScale`) is unchanged; the narrower left column may trigger one more density step on dense slides, which is expected behavior.
