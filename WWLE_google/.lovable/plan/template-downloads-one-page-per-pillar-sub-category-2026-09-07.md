# Template downloads: one page per pillar sub-category

Today the PDF and Excel template downloads produce one page/worksheet per pillar. Change them so pillars that have sub-categories produce a separate page per sub-category.

## What changes

- Continuous Improvement → one page for Operations, one for Commercial.
- Safety, Health & Wellness → Operations, Commercial.
- Our Customers → Operations, Growth — Branded, Growth — Non-Branded.
- Our People and Philanthropy have no sub-categories, so they stay as a single page each.
- Sub-category pages follow the same order used on the Home page; initiative numbering restarts at 1 on each page.
- The top band keeps the pillar name on the right, and the left label shows the sub-category (e.g. "Operations") instead of a combined list. Pillar Goal Statement and Pillar KPIs repeat on each sub-category page, since they are pillar-level.
- Excel worksheet names combine pillar and sub-category, trimmed to Excel's 31-character limit (e.g. "Continuous Improvement — Ops").
- Only pages with at least one initiative appear. Builder drafts follow the same grouping, with an "Unassigned" page for drafts without a pillar.

## Technical details

- `src/lib/template-sheet/build.ts`: `PillarSheet` gains `subgroup` and a `sheetTitle`. `buildPillarSheets` splits each category by subgroup using existing `orderSubgroups` / `orderCategoryInitiatives` helpers rather than emitting one sheet per category; categories with an empty `subgroupOrder` emit a single sheet as now. `buildDraftSheets` buckets by `category + subgroup` the same way.
- `export-pdf.ts`: no structural change — it already renders one page group per sheet; the band's left cell uses the new sub-category label.
- `export-xlsx.ts`: worksheet name derived from `sheetTitle` through the existing `safeSheetName` truncation.
- `src/lib/__tests__/template-sheet.test.ts`: extend to cover splitting a category into two sub-category sheets, per-page renumbering, subgroup-free categories staying single, and worksheet-name truncation.

No database or schema changes.
