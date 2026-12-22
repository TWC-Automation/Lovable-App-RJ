# Show true past-quarter data in Quarter management

## What I found
- Q2 2026 and Q3 2026 were both saved when they were locked. The saved text really differs from today's: for example Current Results changed on 36–37 of 37 initiatives, and overall status changed on 19.
- The problem is the **chart images**. The past-quarter viewer pulls KPI charts from today's live charts, not from the saved copy. So every chart you see in Q2/Q3 is the current chart, which makes the slides look current.
- Q3's saved copy includes its chart list (36 charts). Q2 was locked before chart saving existed, so Q2 has no chart record. Its text is correct, but its original charts can't be recovered.
- When someone replaces a chart today, the old picture file is deleted. That can break a past quarter's chart even when the saved copy points to it.

## Changes
1. **Past-quarter viewer and its PDF export use the saved charts.** When the saved quarter has a chart list (Q3 and later), show those charts. If a quarter has no chart list (Q2), show "Chart not saved for this quarter" instead of today's chart.
2. **Keep old chart files that a locked quarter still uses.** When a chart is replaced or removed, delete the old file only if no locked quarter refers to it.
3. **Add a small note in the viewer header for Q2:** "Charts were not saved for this quarter."

## Technical details
- Pass the snapshot's `kpiImages` into `ArchiveReviewDialog` (users.tsx and ArchiveDialog.tsx), and give `InitiativeSlide`, `KpiZoomOverlay` and `exportSlidesToPdf` an optional image-source override instead of reading `kpiImageCache` / `initiative_kpi_images`.
- In `deleteKpiImage` / replace paths, skip storage removal for URLs found in any `quarter_locks.snapshot->kpiImages` (via a server function check).
- Tests: archived slides choose snapshot images over live ones; a missing chart list shows the placeholder; a referenced file is not deleted.
- Before going further, I'll check whether Q3's saved chart files still exist in storage. Any that are missing can't be restored.
