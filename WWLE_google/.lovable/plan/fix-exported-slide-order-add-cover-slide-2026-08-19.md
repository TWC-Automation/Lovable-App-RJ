# Fix exported slide order + add cover slide

## What changes

1. **New cover slide (page 1)** — a title slide reusing the existing section-divider background/layout, with the headline "WPA WONDERFUL WAY" and the quarter label underneath (same styling as the section dividers). This becomes the first page of every export.
2. **Page 2 onward** — the existing order is preserved: section divider ("Safety, Health & Wellness"), then that section's summary page, then that section's initiatives, then the next section, and so on.
3. **Initiative order inside a section now matches the Home page** — the export currently groups initiatives by pillar only, so it ignores the subgroup ordering the Home page applies (e.g. Operations before Commercial, then Growth — Branded, Growth — Non-Branded). Initiatives will be ordered by subgroup first (using each pillar's defined subgroup order, unknown subgroups alphabetically last), then by their existing sort order within the subgroup — identical to Home.
4. The same ordering fix is applied to Presenter view so the on-screen deck and the PDF stay in sync. The cover slide is added to the export only (Presenter keeps starting at the first section divider) unless you want it there too. Yes add the cover slide to the presenter mode.

## Technical notes

- Add `CoverSlide` (or a `title` variant of `SectionDividerSlide`) in `src/components/slide/`.
- Extract a shared ordering helper (subgroup-aware grouping already implemented inline in `src/routes/_authenticated/index.tsx`) into `src/lib/initiatives/model.ts` so Home, Presenter, and export all consume one function.
- Update `buildEntries`/`renderEntry` in `src/lib/exportSlidesPdf.ts` to emit a `cover` entry first and to use the shared ordering; update the `entries` memo in `src/routes/_authenticated/present.tsx` to use it as well.
- Slide numbering/totals (`index`, `total`) shift by one for the summary footer; they will be recalculated so counts stay correct.
- Add a unit test for the ordering helper.