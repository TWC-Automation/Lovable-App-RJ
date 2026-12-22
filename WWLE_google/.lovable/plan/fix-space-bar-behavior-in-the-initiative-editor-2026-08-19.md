# Fix space bar behavior in the initiative editor

## What you're seeing

In Edit mode, pressing space at the very start of the Title (or a Current Results row) drops the space and throws the caret to the end of the text; pressing space at the very end does nothing.

## What I verified

Driving the editor in a headless Chromium here, every field accepted a leading and a trailing space (title, Leader, Background, Goal, Methods/Next Actions cells, Current Results rows), and none of the editor code trims or rewrites text while typing. So the cause is not confirmed yet — it is specific to the Lovable Windows app's embedded browser, where something outside the field is consuming the space keystroke and forcing React to rewrite the field value (which is what snaps the caret to the end).

Because the cause is unconfirmed, step 1 of the work is reproducing it in that environment, not assuming a fix.

## Plan

1. Reproduce and pin down the swallower
   - Add a temporary diagnostic in the editor that records space keydown events and whether they were prevented/handled before reaching the field, and check it in the Windows app on the Title field and a Current Results row.
   - This tells us whether the space is being cancelled by a host/overlay key handler or by a React re-render.

2. Make the space keystroke reach the field
   - Stop space keydown propagation on the editor's text fields so no ancestor or injected handler can cancel it, and ignore any handler that calls preventDefault on space inside a text field.

3. Make the caret immune to re-renders
   - Change the Title field and the Current Results row inputs so the browser's own text buffer stays authoritative while typing: React reads changes out of the field instead of rewriting the field's value on every keystroke. The caret then cannot be reset mid-typing, even if a re-render happens.
   - Values still flow into the same draft state, so Save / Cancel behavior is unchanged.

4. Verify
   - Re-run the automated space test across all editor fields.
   - Confirm in the Windows app: space at the very start, in the middle, and at the very end of the Title and a Current Results row; then Save and confirm the stored text is trimmed as before.

## Technical notes

- Files touched: `src/routes/_authenticated/initiative.$slug.tsx` (the `AutoTextarea`, `CellInput`, and Leader input; plus a temporary diagnostic in step 1, removed before the change ships).
- Uncontrolled inputs get a `key` tied to entering/leaving Edit mode so switching initiatives or cancelling still resets the visible text.
- No schema, database, or server-function changes; trimming stays where it is today (on Save only).
- Existing tests in `src/lib/__tests__/model.test.ts` cover the trim-on-save behavior and must keep passing.
