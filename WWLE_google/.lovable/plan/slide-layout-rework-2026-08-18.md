# Slide layout rework

Applies to every initiative slide in Present mode and PDF export (same component).

## New arrangement

```text
+-------------------------------------------------------------+
| logo                              category pill   quarter    |
| SUBGROUP · #CODE                        [status icon]        |
| Initiative Title                            Overall          |
|                                          Leader: Name        |
+------------------------------+------------------------------+
| Background                   | KPI chart                     |
| Goal Statement               | Next Actions (table)          |
| Methods (table)              | Current Results (bullets)     |
+------------------------------+------------------------------+
```

- Leader moves out of the kicker line and sits under the "Overall" label beneath the status icon.
- Background and Goal Statement stack vertically instead of sitting side by side.
- Right column order becomes KPI chart, then Next Actions, then Current Results.
- Next Actions becomes a table matching Methods: Description / Owner / Timing / Status, same header rule, row borders, and column widths.

## Technical notes

- Only `src/components/slide/InitiativeSlide.tsx` changes; no data model, schema, or editor changes.
- Kicker line becomes `SUBGROUP · #CODE`; leader renders as small bold text under the status block.
- Replace the Next Actions `<ul>` with the same `<table>` markup used by Methods (`StatusIcon` at 24px, `status ?? "on_track"`).
- Keep the existing per-section item caps (methods 6, next actions 4) and 22px body text so slides still fit 1080px.
