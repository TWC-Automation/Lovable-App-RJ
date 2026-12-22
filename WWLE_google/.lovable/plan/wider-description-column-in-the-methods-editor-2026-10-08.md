# Wider Description column in the Methods editor

## What changes (initiative edit page, Methods table only)

1. **Side columns wrap instead of stretching.** Control Item, Owner, Supporting Team and Sign Offs become text boxes that wrap onto extra lines and grow taller as needed, instead of one-line boxes that hold a fixed width. Their columns get narrower.
2. **Narrower columns.** Control Item, Owner, Supporting Team and Sign Offs drop to about 6rem each, and Timing to about 7rem. The date picker and the red-text toggle work as they do now.
3. **Smaller status picker.** The four status icons sit in a 2x2 grid instead of one row, so the Status column is about half as wide.
4. **Description takes the space that frees up.** The Description column fills all remaining width.

Nothing changes in Next Actions, on the slides, in the PDF export, or in the saved data. Pressing Enter in the wrapping boxes won't add a line break, so each value stays on one line when saved; it only wraps on screen.

## Technical notes

- `src/routes/_authenticated/initiative.$slug.tsx`:
  - Add a `WrapCellInput` (an auto-growing `<textarea rows={1}>` that uses `useSyncedFieldValue`, blocks Enter, keeps spellcheck, and is disabled outside edit mode). Use it in the four Methods text cells.
  - Header widths: `w-24` for the wrap columns, `w-28` for Timing, `w-20` for Status. Add `align-top` to the cells.
  - `CompactStatus` gets an optional `grid` layout (`grid grid-cols-2`), used only in Methods.
- No changes to the model, schema or database. The existing vitest suite runs after the change, and the layout gets checked in the browser in edit mode.
