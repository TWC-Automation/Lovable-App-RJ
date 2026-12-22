# Slide chrome rework: aligned tables, green header bar, cleaner footer

## 1. Align Methods and Next Actions

On the initiative slide, "METHODS" and "NEXT ACTIONS" currently start at different
heights because the left column stacks title/background/goal above Methods while the
right column stacks the KPI + Status/Leader block above Next Actions.

Fix: split the body into two grid rows.

```text
row 1  | title + background + goal        | KPI chart + Status/Leader |   <- both cells
       |                                  |                           |      same height
row 2  | METHODS + table                  | NEXT ACTIONS + table      |   <- same top edge
       |                                  | CURRENT RESULTS           |
```

Row 1 stretches to the taller of its two cells, so Methods and Next Actions headings
sit on the same line and both tables start at the same y. Whichever side is shorter
gains the extra whitespace above the heading (in practice Methods moves down to meet
Next Actions, as requested).

The "Q3 2026" label above the Status indicator is removed — the quarter already appears
in the footer and on the divider/cover slides.


## 2. Footer without the logo

```text
© 2026 Wonderful Pistachios and Almonds    WW QUARTERLY REVIEW · Q3 2026    12 / 37
        (left)                                    (centered)                (right)
```

The logo leaves the footer (it moves into the header bar). Copyright is left-aligned,
the quarter line is truly centered, page number stays right.

## 3. Taller green header bar

The 12px green stripe grows to a slim bar (~56px) that holds:

- the white non-stacked WPA logo on the left (height ~28px), and
- "CONFIDENTIAL" centered in the bar, uppercase, letter-spaced, ~18px, in a dark
  tone that reads on WPA green (near-black at ~65% opacity).

The corner "CONFIDENTIAL" marker is removed. Because the bar is taller, the auto-fit
logic sees slightly less body space and adjusts type down automatically — no clipping.

## 4. Other slide types

- Section summary slides get the same green header bar (logo + centered CONFIDENTIAL)
  and the same footer treatment; their in-slide logo/header row drops the duplicate logo.
- Cover and section divider slides keep their artwork; the corner marker is replaced by
  a centered bottom line reading `CONFIDENTIAL · © 2026 Wonderful Pistachios and Almonds`.

## Technical notes

- Files: `src/components/slide/InitiativeSlide.tsx`, `SectionSummarySlide.tsx`,
  `CoverSlide.tsx`, `SectionDividerSlide.tsx`, `SlideChrome.tsx`.
- `SlideChrome.tsx`: replace `SlideConfidential` with a `SlideHeaderBar` component
  (green bar, `BrandLogo variant="horizontal-reverse"`, centered CONFIDENTIAL) and keep
  `copyrightLine`. Existing `copyrightLine` unit tests stay valid.
- Initiative body becomes `grid grid-cols-12 grid-rows-[auto_1fr] items-start` with the
  four cells placed explicitly (`col-span-6 row-start-1 / row-start-2`), so row 1 height
  is shared. Row 1 cells use `h-full` where needed.
- `useFitScale` needs no change: it measures `bodyTop` from the live DOM, so the taller
  header is accounted for on screen and in PDF export alike.
