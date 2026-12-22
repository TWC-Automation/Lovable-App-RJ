# Move KPI title suggestion into the upload flow

Today the suggestion appears as a persistent bar above the chart images. Replace it with a one-time dialog that is part of uploading.

## New flow

1. User uploads / drops / pastes a chart image and crops it as today.
2. On confirm, the image saves and a "Suggested KPI Title" dialog opens immediately, showing a spinner while AI reads the chart.
3. The suggestion appears in an editable text box, so the user can accept it as-is or type their own wording.
4. Buttons: "Use title" (writes it into the KPI title draft field) and "Skip" (closes, changes nothing). If AI can't read a title, the dialog says so and the box starts empty — the user can still type one or skip.
5. Title only becomes permanent when the page's Save button is clicked, same as today.

The suggestion bar above the images is removed entirely, along with the standalone "Suggest title" button.

## Technical detail

- `src/components/kpi/KpiImageEditor.tsx`: drop the suggestion bar JSX and `onSuggestClick`/`activePath` suggestion entry point; keep `runSuggestTitle` but have it feed dialog state (`suggestOpen`, `suggesting`, `suggestion`, `suggestNote`). Trigger it from `onCropConfirm` right after `upsertKpiImage` succeeds, when `onSuggestTitle` is provided.
- New `src/components/kpi/SuggestTitleDialog.tsx`: shadcn `Dialog` with loading state, editable `Input` bound to the suggestion, Use/Skip actions. Named export, Tailwind only.
- No API or database changes — `/api/kpi/suggest-title` and the editor's title field stay as-is.
