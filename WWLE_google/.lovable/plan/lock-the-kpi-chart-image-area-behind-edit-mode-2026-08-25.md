# Lock the KPI chart image area behind Edit mode

Right now the KPI Chart Image card stays fully interactive when the page is in read-only mode: the upload dropzone, drag-and-drop, paste, Remove, Replace original, stylize, and "Use this" selection all work without clicking Edit. Only the KPI title field respects Edit.

## What changes

The KPI image editor gains a read-only mode driven by the same Edit toggle as the rest of the page.

When Edit is NOT selected:
- No "Click to upload a chart image" button; when no image exists, show a short read-only note instead.
- Drag-and-drop and Ctrl/Cmd+V paste are ignored (no drop highlight, no crop dialog).
- Remove, Replace original, Generate stylized version, Regenerate, the feedback chat, and the Original/Stylized "Use this" buttons are hidden.
- Existing original/stylized images still display, and the "Presenter slide is using: …" line still shows.

When Edit IS selected, behavior is exactly as today, including the suggested-title dialog after cropping.

## Technical notes

- `src/components/kpi/KpiImageEditor.tsx`: add a required `editable: boolean` prop. Guard `acceptImageFile`, `onDrop`, `onPaste`, and the drag-over handler on it; conditionally render the upload button, Remove, Replace, stylize buttons, `StylizeFeedback`, and pass `disabled` through to `ImageCard`/stylized selection controls.
- `src/routes/_authenticated/initiative.$slug.tsx`: pass `editable={isEditing}`. Keep the existing conditional `onSuggestTitle`.
- Presentation-only change; no data, RLS, or API changes.
