# Slide header + table column tightening

Applies to the initiative slide (Present mode and PDF export).

## Table columns

In both Methods and Next Actions, the Owner / Timing / Status columns are currently fixed wide (`w-44`, `w-36`, `w-14`), leaving big gaps. They become content-width columns: Description keeps all the flexible space, Owner and Timing shrink to fit their text (no wrapping), and Status stays just wide enough for the icon.

## Header block

```text
[category pill]  SUBGROUP #CODE          |   KPI chart      | Q3 2026
                                         |                  | [status]
Initiative Title                         |                  | Overall
                                         |                  | Leader
                                         |                  | Name (larger)
```

- `SUBGROUP · #CODE` moves onto the same line as the category pill, to its right, and the middle dot is removed (`SUBGROUP #CODE`).
- The quarter label moves out of the left column and sits above the overall status icon in the right column.
- Leader: the word "Leader" stays on its own line and the leader's name renders on the line below it, with the name's font size increased by 8px.

Colors, pill shape, footer, and auto-fit behavior are unchanged.

## Technical notes

- `src/components/slide/InitiativeSlide.tsx` only.
- Header: pill and kicker share one flex row; drop `· `; remove the quarter span from the left column.
- Right column status block: render quarter label above `StatusIcon`, then "Overall", then "Leader", then the name on its own line at the larger size.
- Tables: replace `w-44`/`w-36` with `whitespace-nowrap` + `w-px` (shrink-to-content) on Owner/Timing headers and cells, keep Description as the flexible column, and leave Status narrow for the icon.
