# Auto-snip the Pillar KPI box into the PDF and Excel templates

## What you'll see
1. When the Builder reads a photo, the AI also finds the box around the Pillar KPI charts and cuts it out on its own.
2. In Step 2, each draft card shows a small **Pillar KPI snip** preview under the Pillar KPIs text, with a "Detected automatically" label.
3. Click **Adjust snip** to open the photo with the box drawn on it. Drag the corners/edges to fix it, then **Save**. You can also **Remove snip** or, if the AI found nothing, **Draw snip** yourself.
4. The snip shows inside the "Pillar KPIs" box of the downloaded PDF and Excel templates (Builder draft templates), below the "Pillar KPIs:" label, scaled to fit without cropping.
5. The snip is saved with the draft, so every admin sees it and it survives reloads.

## Scope limits
- Only Builder draft templates get the picture. The "Current initiatives" templates (and the Export menu versions) stay text-only, since live initiatives don't keep source photos.
- If several drafts on one pillar page have snips, the first one is used (same rule as the KPI text today).
- Snips are not copied onto live initiatives when you publish.

## Technical details
- Prompt (`initiative-intake-prompt.ts`): ask for `pillarKpiBox: {x,y,w,h}` as 0–1 fractions of the image plus `sourceIndex`; zod schema optional, clamped to 0–1, dropped if tiny.
- Draft model (`initiativeIntake.ts`): add `pillarKpiSnip?: { sourcePath, box, auto: boolean }`; stored in existing draft JSON, no new table. Saving reuses existing autosave.
- Crop is done in the browser from the private intake image (signed URL) into a canvas; no extra image files stored.
- New `KpiSnipEditor` dialog reusing the existing cropper component in Free ratio mode, initialized from the AI box.
- `template-sheet/build.ts`: add `kpiSnip?: { dataUrl, width, height }` to `PillarSheet`; draft exports resolve snips to PNG data URLs before export.
- `export-pdf.ts`: draw with `addImage` inside the KPI cell (`didDrawCell`), keeping aspect ratio; `export-xlsx.ts`: `ws.addImage` anchored in the KPI merged range under the label.
- Tests: box validation/clamping, sheet picks first snip per page, PDF/Excel include image when present and not when absent.
- README Builder section updated.
