# Filter initiatives by status

Make the four status boxes on the home page (Complete, On Track, At Risk, Stopped) clickable filters for the initiative list below.

## Behavior

- Clicking a status box filters the cards below to only that status. The box shows an active state (status-tinted background + border, matching the existing status color tokens).
- Clicking the active box again clears the filter (toggle). A small "Show all" control appears next to the filter row while a status filter is active.
- Status filter combines with the existing owner filter (both applied together).
- The counts inside the boxes keep reflecting the owner-filtered set, so they stay stable while you toggle between statuses.
- Pillar list in the left sidebar and its count badges reflect the filtered set, and pillars with zero matches are hidden — same rule the owner filter already uses.
- Empty state: if the combined filters match nothing, show the existing dashed empty-state card with wording covering the status (and owner, when set) plus a button to clear filters.
- Boxes are real buttons: keyboard focusable, `aria-pressed`, accessible label like "Filter to At Risk initiatives".
- Selection persists across reloads in localStorage, same pattern as the owner filter.

## Technical notes

- New hook `src/lib/use-status-filter.ts` mirroring `useOwnerFilter` (localStorage key `wpa.statusFilter`, validated against `ALL_STATUSES` on read).
- `src/routes/_authenticated/index.tsx`: derive `initiatives` from owner filter first (for counts), then apply the status filter for the rendered list, sidebar counts, and `visibleCategories`.
- Replace the static count `div`s with buttons; keep layout/spacing identical, add active styling via the existing `--color-status-*` tokens (no hardcoded colors).
- Extend the empty-state block to cover status-only and combined cases.
- Add a unit test for the status-filter hook's parse/validate helper.
