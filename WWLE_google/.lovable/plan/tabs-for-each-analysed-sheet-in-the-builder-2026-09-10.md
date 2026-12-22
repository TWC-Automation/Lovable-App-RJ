# Tabs for each analysed sheet in the Builder

Today every draft read from a photo is appended to one long list in step 2, so reviewing the newest items means scrolling past everything already there. Step 2 becomes a tabbed area: one tab per set of images that was read together, plus an "All drafts" tab.

## Behaviour

- Each time you press "Read selected images", the drafts produced get their own tab.
- Tabs are labelled by pillar: "Our People", "Our Customers", and so on. If two tabs are for the same pillar, a number is added — "Our Customers 2". Drafts with no pillar chosen yet show "Unassigned"; a tab whose drafts span more than one pillar uses the pillar of its first draft.
- Each tab shows its number of drafts and an amber dot when items in it still need review.
- After reading new images, the new tab is selected automatically so the new drafts are the first thing you see.
- An "All drafts" tab keeps the current full-list view for the whole year.
- Everything else in step 2 stays as it is: the source-photo panel on the right follows the selected draft, template download, preview and publish still act on all drafts for the year, and the counts in the step heading still cover the whole year.
- Tab grouping is derived from the images a draft was read from, so it survives a reload and other admins see the same tabs. Discarding every draft in a tab removes that tab.
- If a draft's pillar is changed, its tab label follows the new pillar name.

## Technical notes

- Grouping key: the draft record's `sourcePaths` joined into a stable signature. Records with no source paths fall into a "Manual" group.
- Group ordering: by the earliest `updatedAt` in the group, so tabs appear in the order the sheets were read.
- Add `src/lib/initiative-drafts.ts` helpers `groupDraftsBySource(records)` returning `{ key, label, records, pendingCount }[]`, with label resolution against `CATEGORIES` names plus the same-pillar numbering, and unit tests in `src/lib/__tests__` covering labels, duplicate pillars, unassigned, and ordering.
- In `src/routes/_authenticated/admin/initiative-builder.tsx`: add `activeTab` state (`"all"` or a group key), render the tab strip above the draft column, filter the rendered `IntakeDraftCard` list by the active group, and set `activeTab` to the new group key inside `extract()` alongside the existing `setActiveDraftId`. Reset to `"all"` when the active group disappears.
- Tab strip uses existing shadcn `Tabs` primitives with the current card/border tokens; no new dependencies, no data-model or backend change.
