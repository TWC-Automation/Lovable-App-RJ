# Centered table columns, copyright footer, Confidential marker

## 1. Center Owner / Timing / Status columns

On the initiative slide (Present mode and PDF export), the Owner, Timing, and Status columns in both the Methods and Next Actions tables become center-aligned (headers and cells). The `#` column and Description stay as they are.

## 2. Footer copyright

The black footer gains a copyright notice:

```text
[WPA logo]    © 2026 Wonderful Pistachios and Almonds    WW QUARTERLY REVIEW · Q3 2026    12 / 37
```

The year is taken from the quarter label shown on the slide (e.g. "Q1 2027" renders "© 2027"), not from the system clock, so archived and future quarters stay correct. Applies to the initiative slides and section summary slides (the two slide types with a footer). The cover and divider slides get the same copyright line placed in their existing bottom area, matching their styling.

## 3. Confidential marker

A small uppercase "CONFIDENTIAL" marker sits in the top-right corner of every slide type (cover, divider, summary, initiative), outside the auto-fit content area so it never affects scaling or gets clipped. Muted grey on light slides, muted white on the dark divider/cover, sized in the chrome range (~20px) with wide letter spacing.

## Technical notes

- Files: `src/components/slide/InitiativeSlide.tsx`, `SectionSummarySlide.tsx`, `CoverSlide.tsx`, `SectionDividerSlide.tsx`.
- Add a shared `SlideConfidential` component (and a small `copyrightLine(quarterLabel)` helper) so all four slides render identical chrome; the helper parses the trailing 4-digit year from the quarter label and falls back to the current year if absent.
- Tables: add `text-center` to the Owner/Timing/Status `th`/`td` cells; status icon wrappers get `justify-center`.
- The Confidential marker is absolutely positioned inside the slide root (`InitiativeSlide` places it above `outerRef`, not inside `innerRef`) so `useFitScale` measurement is unchanged.
- Unit test for `copyrightLine` in `src/lib/__tests__/`.
