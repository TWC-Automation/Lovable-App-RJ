# Pillar KPI snip only, once per image + no extra Method row

## What changes

1. **Builder, step 2 — Pillar KPI picture shown once on top**
   - Remove the "Pillar KPIs (shared by the pillar)" text box and the per-initiative KPI snip from every draft card.
   - Add a single "Pillar KPIs" picture panel at the top of each image tab (above the draft cards), using the same crop/adjust controls as today.
   - Changing that picture applies to every draft that came from that image, so the template and publish stay consistent.
   - The "All drafts" tab shows one panel per pillar/image group instead of repeating it on each card.
   - The Pillar goal statement box stays where it is (not part of this request).

2. **Template download (PDF and Excel) — Pillar KPIs box**
   - The box shows the label "Pillar KPIs:" in the top-left and the snip picture only. No transcribed KPI text.
   - If no snip exists, the box is left blank with the label (space for hand-adding charts, as now).

3. **Template download — Methods rows**
   - Stop adding the empty extra Method row after the last method. Each initiative shows only its real methods (max 5).

## Technical details
- `src/lib/template-sheet/build.ts`: drop `withTrailingBlank` for both draft and live builders; set `kpis` to "" for sheets (Excel `Pillar KPIs:` label only, PDF label only).
- `export-pdf.ts` / `export-xlsx.ts`: render label + image only.
- `IntakeDraftCard.tsx`: remove `pillarKpis` field and `KpiSnipSection`.
- Builder route: render one `KpiSnipSection` per source group (`groupDraftsBySource`), writing `pillarKpiSnip` to all drafts in the group via the existing autosave.
- `initiativeIntake.ts`: exclude `pillarKpis` from uncertainty checks so hidden text never blocks publishing.
- Update template-sheet tests (no trailing blank row, no KPI text) and add one for group-wide snip update.
