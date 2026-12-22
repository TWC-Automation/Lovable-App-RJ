# Slide: KPI beside Overall/Leader + guarantee nothing is cut off

## Layout change

The status block leaves the title bar. The title now spans the full width; the right column starts with a KPI row:

```text
+-------------------------------------------------------------+
| logo                          category pill        quarter   |
| SUBGROUP · #CODE                                             |
| Initiative Title                                             |
+------------------------------+------------------------------+
| Background                   | KPI chart      | [status]     |
| Goal Statement               |                | Overall      |
| Methods (table)              |                | Leader: Name |
|                              | Next Actions (table)          |
|                              | Current Results (bullets)     |
+------------------------------+------------------------------+
```

- KPI moves to the top of the right column, with the overall status icon, the "Overall" label, and the leader name stacked to its right.
- Next Actions then Current Results follow below, unchanged in order.

## Making sure all data shows

Two problems today: rows are hard-truncated (Methods capped at 6, Next Actions at 4) and long content overflows the fixed 1080px slide, so Current Results can be pushed off the bottom.

Fix both:

1. Remove the row caps — every method and next action renders.
2. Add auto-fit: the slide body measures its rendered height and, when it exceeds the available space, scales body typography down in steps (22px → 20 → 18 → 16, with table/bullet padding tightening in step) until it fits. Headers, title, footer, and the KPI chart keep their size.
3. If content still cannot fit at the smallest step, the body shrinks proportionally as a whole rather than clipping, so no row is ever hidden.

Auto-fit runs in Present mode, the on-screen slide preview, and the PDF export path (same component), and settles before the export capture so PDFs match the screen.

## Technical notes

- `src/components/slide/InitiativeSlide.tsx`: restructure the title bar and right column; drop `.slice(0, 6)` / `.slice(0, 4)`.
- New auto-fit hook (e.g. `src/hooks/useFitScale.ts`): a ref on the body wrapper, `ResizeObserver` + measured `scrollHeight` vs. available height, returning a density step and a final fractional scale. Body text sizes come from a CSS variable set from that step so tables and bullets scale together.
- Export path (`src/lib/exportSlidesPdf.ts`) already polls for mount; add a wait until auto-fit reports settled so captures never race the measurement.
