# Editable KPI title

## Where the current title came from

The highlighted green text on the slide is `KPI · <kpi name>`. For this initiative the stored KPI name is:

"Improve Services by Reducing Non-Value Added Tasks by 15% in Commercial Processes"

which is identical to the initiative title. That came from the original data load: when the initiatives were transcribed from the April PDF, each initiative got one KPI whose name defaulted to the initiative title, because the source deck didn't state a separate KPI label. Nothing since then has ever let an owner change it, so every slide repeats the initiative title above the chart.

## What to build

Add a "KPI title" text field to the initiative editor, inside the existing "KPI Chart Image" card:

- Read-only until "Edit" is clicked, like every other field.
- Edits go into the same draft buffer and only persist on Save (with the existing concurrency check).
- The Slide Preview updates as it's typed, so the owner sees the green heading change.
- If the title is left blank, the slide heading shows just "KPI" instead of "KPI · ".
- Existing titles are untouched — owners shorten them as they update each initiative.

## Technical notes

- `src/routes/_authenticated/initiative.$slug.tsx`: add a controlled input bound to `v.kpis[0].name` with an `updateKpiName` draft updater (same pattern as other fields, using the synced-field-value hook so spell-check and caret behaviour match).
- `src/lib/initiatives/save.functions.ts` already persists `content.kpis`, and `kpiSchema.name` is already `shortText` (max 200), so no schema or migration change is needed.
- `src/components/slide/InitiativeSlide.tsx`: make the section title `name ? \`KPI · ${name}\` : "KPI"`.
- `src/components/slide/KpiZoomOverlay.tsx` and `KpiChart.tsx` alt text keep using the same name, so both follow automatically.
- Add a unit test for the heading helper if the label logic is extracted; otherwise cover it in the existing slide-chrome test file.
