# Preview the draft year exactly as the Home page looks

Today "Preview 2027 draft" opens the slide/presentation view. This changes it so the preview shows the draft in the real Home page layout — the same pillar sections, sub-section headings, and initiative tiles you see on the home page — so you know exactly what will appear once you publish.

## What you will see

- Clicking "Preview 2027 draft" opens a full-screen preview that mirrors the Home page: quarter line, pillar sections with their icons and counts, sub-sections (for example Operations / Commercial), and the same initiative tiles with code badge, status icon, title, background text, leader and updated line.
- Tiles are not clickable in the preview (the initiatives don't exist yet), and the owner/status filter boxes are left out since there is nothing to filter yet.
- A small toggle at the top of the preview switches between "Home view" and "Slides" so the existing presentation preview is still available.
- Drafts missing a pillar appear in an "Unassigned" group at the end, so nothing is silently hidden.

## Technical details

- Extract the pillar/sub-section/tile rendering from `src/routes/_authenticated/index.tsx` into a reusable presentation component `src/components/home/HomeInitiativesView.tsx`:
  - Props: `initiatives`, `categories` (defaults to `CATEGORIES`), optional `linkTiles` (default true), optional collapse handling.
  - `InitiativeCard` moves into `src/components/home/InitiativeCard.tsx` and renders a `Link` when `linkTiles` is true, otherwise a plain `div` with the same classes.
  - `index.tsx` keeps hero, filters, sidebar, collapse state and scroll progress, and renders the extracted view — no visual change to the home page.
- New `src/components/intake/DraftHomePreviewDialog.tsx`: full-screen `Dialog` with a Home view / Slides toggle. Home view renders `HomeInitiativesView` with `linkTiles={false}` over `draftsToInitiatives(drafts)`; Slides reuses the existing `ArchiveReviewDialog` content path.
- `src/routes/_authenticated/admin/initiative-builder.tsx` opens the new dialog instead of `ArchiveReviewDialog` directly, passing the same `previewInitiatives` memo plus the target year label.
- Unassigned-pillar drafts: `draftsToInitiatives` already keeps unmatched items at the end; the view renders leftovers under an "Unassigned" heading.
- Tests in `src/lib/__tests__/`: cover grouping/ordering used by the view (pillar order, subgroup order, unassigned tail). No data, schema, or server function changes.
