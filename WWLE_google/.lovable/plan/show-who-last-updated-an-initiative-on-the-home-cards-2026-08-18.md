# Show who last updated an initiative on the home cards

## What changes
On each initiative tile, the footer line currently reads:

```text
Jack M                          Updated 2026-06-30
```

It will read:

```text
Jack M                 Updated 2026-06-30 by Jack M
```

The left name stays the initiative leader/owner (used by the owner filter). The right side gains the person who saved the last edit, taken from the stored `updated_by` value. When no updater is recorded, the line falls back to just `Updated <date>`.

## Technical detail
- Edit only the `InitiativeCard` footer in `src/routes/_authenticated/index.tsx`.
- Use `initiative.updatedBy` (already mapped from the `initiatives.updated_by` column in `src/lib/initiatives/service.ts`) — no schema, query, or server changes.
- Keep the existing muted-foreground styling; the updater name renders in the same muted text, with the date unchanged.

## Note
Today every row's `updated_by` equals the initiative leader, so both names will look the same until owners start saving edits themselves. If you'd rather show only the updater and drop the duplicate leader name, say so and I'll adjust.
