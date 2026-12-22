# Header moves into the left half; KPI starts at the very top right

## Layout

Everything currently spanning the full slide width (category pill, quarter, `SUBGROUP · #CODE`, initiative title) moves into the left column. The right column begins at the top of the slide with the KPI + Overall/Leader block.

```text
+---------------------------+---------------------------+
| [category pill]  quarter  | KPI chart    | [status]   |
| SUBGROUP · #CODE          |              | Overall    |
| Initiative Title          |              | Leader     |
|                           +---------------------------+
| Background                | Next Actions (table)      |
| Goal Statement            | Current Results (bullets) |
| Methods (table)           |                           |
+---------------------------+---------------------------+
| footer                                                |
+-------------------------------------------------------+
```

- The two halves stay an even 6/6 split, starting just below the top green stripe.
- Title, kicker, pill, and quarter keep their current sizes and styling; only their position changes.
- Footer is unchanged.

## Fitting

The auto-fit body wrapper now starts at the top of the slide (below the stripe), so more vertical space is available for content. Title/kicker/pill/quarter keep fixed sizes and are excluded from the density stepping; the section content below them still scales as it does today so nothing is cut off.

## Technical notes

- `src/components/slide/InitiativeSlide.tsx` only: remove the separate header and title-bar rows, place them at the top of the `col-span-6` left column inside the fit wrapper, and start the fit wrapper right after the green stripe (top padding adjusted so the measured available height stays correct).
