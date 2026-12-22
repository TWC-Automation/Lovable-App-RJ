# Date picker for Timing (with the red text option kept)

## What changes for the user

In Edit mode, the Timing cell in Methods and Next Actions becomes a small date button
instead of a plain text box:

- The cell shows the current value (e.g. `6/30`) or `Set date` when empty. Clicking it opens
  a calendar popover; picking a day fills the cell and closes the popover.
- Dates display as `M/D` (e.g. `6/30`) everywhere — editor, slides and PDF export — matching
  the current PPT convention. The year is remembered internally so the calendar reopens on
  the right month, but is not shown.
- The popover also has:
  - "Clear" to empty the cell.
  - "Use text instead" for non-date entries like `Ongoing`, `Q4`, `TBD` — this reveals a small
    text input so those values remain possible. Any existing non-date timing value keeps
    working and simply opens in text mode.
- The red "A" toggle stays right next to the date, inside the Timing column (it currently
  drifts to the far-right edge of the column, next to the Status icons — it will be pulled
  in tight beside the date so it clearly belongs to Timing).

Read-only mode is unchanged: just the timing text, red when flagged.

## Technical details

- New `src/components/editor/TimingField.tsx`
  - Props: `value: string`, `onChange(value: string)`, `disabled`, plus a `trailing` slot for
    the alert toggle.
  - Uses the existing `Popover` + `Calendar` shadcn components (`react-day-picker`,
    `date-fns` are already installed); the calendar gets `pointer-events-auto` so it stays
    interactive inside the popover.
  - Local text mode state, initialized to text mode when the current value doesn't parse as
    a date.
- New helpers in `src/lib/timing.ts` (unit tested):
  - `parseTiming(value)` — parses `M/D`, `M/D/YY`, `M/D/YYYY`, `YYYY-MM-DD` into a `Date`,
    returning `null` for anything else (so free text falls through to text mode). Bare `M/D`
    resolves against the current quarter's year.
  - `formatTiming(date)` — returns `M/D`.
- `src/routes/_authenticated/initiative.$slug.tsx`
  - Methods `timing` and Next Actions `due` cells swap `CellInput` for `TimingField`, keeping
    the same `updateMethod` / `updateAction` calls and the `TimingAlertToggle` trailing slot.
  - Tighten the Timing cell layout so the date control and the "A" sit together on the left of
    the column with a gap before Status.
- Storage stays a plain string in the same `timing` / `due` fields — no schema, migration,
  server function, or slide-rendering changes. Values remain `shortText` in
  `src/lib/initiatives/schema.ts`.
- Tests: add `src/lib/__tests__/timing.test.ts` covering parse/format round-trips, `M/D`
  year resolution, and free-text passthrough; run the existing suite afterwards.
- Verify in the browser: pick a date in a Methods row and a Next Actions row, toggle red,
  switch a row to text mode, and confirm read-only display and the slide preview.
