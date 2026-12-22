# Drag-and-drop KPI images + bold text formatting

## 1. Drag and drop into the KPI Chart Image area

The KPI chart image card currently only accepts a file through the click-to-upload button. Add drop support to the same card:

- The whole card becomes a drop zone (both the empty state and the state where an image already exists, where dropping replaces the original).
- While a file is dragged over it, the card shows a highlighted dashed border and a "Drop image to upload" message.
- Only PNG / JPG / WebP are accepted; anything else shows the existing inline error message.
- A dropped file goes through the existing 16:9 crop dialog first, exactly like the click-to-upload path, so nothing about the upload/stylize flow changes.
- Also accept a paste (Ctrl/Cmd+V of a screenshot) while the card is focused, since that is the same code path and is the most common way these charts arrive.

## 2. Bold selected text

Bold applies to every editable text field on the initiative editor: Title, Leader, Background, Goal, each Current Results bullet, and the Description / Owner / Timing cells in Methods and Next Actions.

How it works for the user:
- Select text in any of these fields and press Ctrl+B (Cmd+B on Mac), or click the small "B" button that appears above the field group / in the editor toolbar.
- The selection is wrapped in bold markers. Pressing the shortcut again on already-bold text removes it.
- In the editor the text shows the markers (`**like this**`); on the Present slides, the section summaries and the PDF export it renders as real bold text.

Why markers rather than a full rich-text editor: the fields are plain inputs/textareas wired to a caret-safe uncontrolled pattern (added earlier to fix the space-bar bug) and the values are stored as plain strings validated by Zod. Storing bold as inline markers keeps that intact, keeps existing data valid, and keeps the PDF/slide renderers simple. A true WYSIWYG would mean replacing every field with contenteditable and changing the stored data shape.

## Technical details

- `src/components/kpi/KpiImageEditor.tsx`: add `onDragOver` / `onDragLeave` / `onDrop` and `onPaste` handlers plus an `isDragging` state on the card wrapper; validate MIME type, then call the existing `onFilePick` so `CropDialog` opens unchanged. No changes to `src/lib/kpiImages.ts`, storage, or the stylize route.
- New `src/lib/richText.tsx`:
  - `toggleBoldInField(el)` — reads `selectionStart`/`selectionEnd` from an input/textarea, wraps or unwraps `**…**`, writes the value back, restores the selection, and returns the new string for the draft state.
  - `RichText` component — parses `**bold**` runs and renders `<strong>`; used for read-only display.
- `src/routes/_authenticated/initiative.$slug.tsx`: shared `onKeyDown` wrapper on `AutoTextarea`, `LeaderInput`, `BodyTextarea`, `CellInput` that intercepts Ctrl/Cmd+B and calls `toggleBoldInField`, keeping the existing `keepSpaceInField` behavior; a small "B" affordance next to the long-form fields and above the tables.
- `src/components/slide/InitiativeSlide.tsx` and `SectionSummarySlide.tsx`: render title, leader, background, goal, bullets and table cells through `RichText`. The PDF export captures the same DOM, so no export changes are needed.
- Zod schemas in `src/lib/initiatives/schema.ts` stay unchanged (still plain strings); the max lengths already accommodate the added markers.
- Unit tests for `toggleBoldInField` (wrap, unwrap, empty selection, nested markers) and for the `RichText` parser in `src/lib/__tests__/`.
