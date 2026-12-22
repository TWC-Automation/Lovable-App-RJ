# Move the KPI title field below the chart image

In the initiative editor's "KPI Chart Image" card, the "KPI title" input currently sits above the image tools. Move it so the order is:

1. Chart image editor (upload, crop, trim, stylize, suggestions)
2. KPI title field, with its helper text

Behavior stays identical: the field is only editable in Edit mode, AI title suggestions still fill it, and changes save only when Save is clicked.

## Technical detail

`src/routes/_authenticated/initiative.$slug.tsx`, lines ~654-679: swap the `<div>` wrapping the `KpiTitleInput` block so it renders after `<KpiImageEditor />` instead of before, keeping spacing classes adjusted (`mt-4` instead of `mb-4`). No other files change.
