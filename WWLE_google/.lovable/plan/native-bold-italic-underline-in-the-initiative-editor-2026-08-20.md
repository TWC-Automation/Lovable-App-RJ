# Native bold / italic / underline in the initiative editor

## What changes for the user

The `**marker**` approach goes away. In Edit mode, the long-form fields get a small floating toolbar with **B**, *I*, and U buttons (matching the screenshot), and formatting shows as real bold / italic / underlined text right in the field while typing. Ctrl/Cmd+B, +I and +U work as expected. Any text already saved with `**markers**` is converted to real bold the first time it loads — nothing to clean up by hand.

Fields that get formatting:
- Background
- Goal
- each Current Results bullet
- the Description cells in Methods and Next Actions

Title, Leader, Owner, Timing and Status stay plain text (they are single-line identifiers that also feed labels, PDF filenames and card titles).

The Present slides and the PDF export render the same bold / italic / underline.

## How it works

Each of those fields becomes a small rich-text field instead of an `<input>`/`<textarea>`:

- The field is a `contenteditable` element driven by the browser's own editing engine, so the caret and space-bar behavior that was fixed earlier stays correct — React never rewrites the text while typing.
- Formatting is stored inline in the same plain string column as today, as a restricted set of tags: `<strong>`, `<em>`, `<u>`, plus `<br>` for line breaks. No new columns, no schema shape change.
- On read, the value is parsed into styled runs; anything that is not one of those tags is escaped and shown as literal text, so pasted rich content or stray HTML can never inject markup.
- Pasting from Word / PowerPoint / a browser keeps bold, italic and underline and drops everything else (fonts, colors, sizes, links).

## Technical details

- Replace `src/lib/richText.tsx` internals with:
  - `parseRichText(value)` → runs with `{ text, bold, italic, underline }`, accepting both the new restricted tags and legacy `**bold**` markers (legacy conversion happens at parse time, and the normalized tag form is what gets written back on the next save).
  - `sanitizeRichHtml(html)` → keeps only `strong`/`em`/`u`/`br`, escapes the rest; used on input, paste and before save.
  - `RichText` renders runs as `<strong>` / `<em>` / `<u>`; `stripRichText(value)` returns plain text for labels, truncation and summaries.
- New `src/components/editor/RichTextField.tsx`: uncontrolled `contenteditable` field with `onInput` → sanitize → push to draft, `document.execCommand`-based bold/italic/underline commands with keyboard shortcuts, a paste handler, and the same disabled/read-only behavior the current fields have.
- New `src/components/editor/RichTextToolbar.tsx`: the three-button B / I / U toolbar, shown for the focused field.
- `src/routes/_authenticated/initiative.$slug.tsx`: swap `BodyTextarea` (Background, Goal), the Current Results row inputs and the Methods / Next Actions Description `CellInput`s for `RichTextField`; delete `BoldButton` and the `toggleBoldInField` key handling. All other fields keep `useSyncedFieldValue` / `keepSpaceInField` untouched.
- `src/components/slide/InitiativeSlide.tsx` and `SectionSummarySlide.tsx` keep using `RichText`, now with the wider run type. PDF export captures the same DOM, so no export changes.
- `src/lib/initiatives/schema.ts`: raise `longText` max from 5000 to 8000 so tag characters don't eat the author's budget; validation runs on the sanitized value so only the allowed tags can be stored. `shortText` fields stay as they are.
- Tests in `src/lib/__tests__/richText.test.ts`: rewrite for `parseRichText` (nested tags, legacy `**` conversion, unclosed tags), `sanitizeRichHtml` (script/style/attribute stripping, `<br>` preserved) and `stripRichText`.
