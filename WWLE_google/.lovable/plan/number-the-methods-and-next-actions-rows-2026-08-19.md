# Number the Methods and Next Actions rows

## What changes

Both tables get a leading row-number column, starting at 1 and counting down each table independently. Numbers are positional (not stored), so they renumber automatically when a row is added, deleted, or reordered.

Applied in two places so the editor and the presented slide match:

1. **Initiative edit page** — a narrow "#" column at the far left of both Methods and Next Actions, shown in both view and edit mode. Read-only text, never an input.
2. **Presentation slide** — the same "#" column at the far left of both tables, styled like the other cells so it scales with the auto-fit font size.

## Technical notes

- `src/routes/_authenticated/initiative.$slug.tsx`: add a narrow `<th>#</th>` header and a `<td>{idx + 1}</td>` cell to both tables (the existing `map` callbacks already expose `idx`).
- `src/components/slide/InitiativeSlide.tsx`: add the same header/cell to both tables using the map index; keep column widths tight (`w-px whitespace-nowrap`) so Description keeps the flexible width.
- No model, schema, or database change — numbering is derived from array order.
