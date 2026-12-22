# Remove page numbers from section summary slides

Section summary slides currently print an "N / M" counter in the footer that uses the whole-deck position, so the number never matches the numbering used on initiative slides. These slides are overview pages, not counted content.

## What changes

- Section summary slides no longer show any page number in the footer. The footer keeps the logo and the "WW Quarterly Review · Qx YYYY" label.
- Numbering on initiative slides is unchanged: they already count only initiatives, so summary (and cover/divider) slides are excluded from the total.

## Technical detail

- `src/components/slide/SectionSummarySlide.tsx`: drop the `index` / `total` props and the footer counter span; keep the footer layout balanced.
- `src/lib/exportSlidesPdf.ts` and `src/routes/_authenticated/present.tsx`: stop passing `index` / `total` to `SectionSummarySlide`.
