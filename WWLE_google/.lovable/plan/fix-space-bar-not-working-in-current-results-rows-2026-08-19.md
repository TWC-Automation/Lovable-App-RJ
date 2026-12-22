# Fix: space bar not working in Current Results rows

## What is happening

Each Current Results row is not stored as its own value. The rows shown in the editor are recomputed on every keystroke by splitting the single stored `currentResults` string on newlines, trimming each line, and dropping empty lines (`resultLines` in `src/lib/initiatives/model.ts`).

So while typing:

- A trailing space is trimmed away immediately, so the space bar looks broken at the end of a line.
- A row that is emptied disappears from the list.
- Rows are re-keyed by index, so focus/caret can jump.

## The fix

Hold the result rows as real editable rows in the draft while editing, and only trim/collapse when saving.

- Keep a `resultRows: string[]` piece of editor state, seeded from `resultLines(initiative.currentResults)` when Edit starts (and re-seeded on cancel).
- `updateResult` / `addResult` / `removeResult` operate on that array directly — no trimming, no filtering, empty rows allowed while editing.
- Mirror the array into `draft.currentResults` via `joinResultLines` so dirty-state detection and save keep working, but do the trim + drop-empties pass only at that boundary on save.
- Read-only (non-editing) display keeps using `resultLines` exactly as today, and the slide/present view is unchanged.

## Technical notes

- Only `src/routes/_authenticated/initiative.$slug.tsx` changes; no schema, model, server function, or slide changes.
- Row keys move from array index to a stable per-row id generated when the row is created, so the caret stays put when rows are added or removed.
- Add a unit test around the trim-on-save behavior (empty rows dropped, interior spaces preserved) in `src/lib/__tests__/model.test.ts`.
