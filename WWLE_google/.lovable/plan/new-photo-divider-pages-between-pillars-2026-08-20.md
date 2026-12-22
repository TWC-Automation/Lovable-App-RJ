# New photo divider pages between pillars

Replace the current light/green divider slides with the photo-based dividers from the uploaded deck: a full-bleed photo background per pillar, with the pillar title rendered by the app in large white uppercase type and the white Wonderful Pistachios & Almonds logo beneath it. No quarter label on dividers. The "WPA Wonderful Way" cover page keeps its current design.

## What changes

1. **Five new background images** — one per pillar (Safety, Health & Wellness; Our People; Our Customers; Continuous Improvement; Philanthropy), taken from the uploaded slides with the baked-in title text and logo removed so the app can draw them itself. Each is registered as a Lovable asset (1920x1080, JPG) so exports stay fast.
2. **`SectionDividerSlide` restyled** — full-bleed background image for the matching pillar, centered white title (large, black weight, uppercase, with a subtle dark scrim behind the text so titles stay legible over busy photos), white horizontal WPA logo centered below the title. Quarter label removed.
3. **Footer** — keeps the existing copyright/confidential footer line, in white for contrast.
4. **Applies everywhere** — Presenter view, the PDF export, and any thumbnail use the same component, so all three update together.
5. **Cover slide untouched.**

## Notes

- Pillar-to-image mapping lives next to the category definitions so a future pillar rename does not break it.
- If a pillar has no background image, the slide falls back to the current styling rather than rendering blank.
- Titles use the app's `CATEGORIES` names (e.g. "Philanthropy" spelled correctly, unlike the source deck's typo).

## Technical notes

- Extract the slide artwork by converting the uploaded `.pptx` in a scratch directory (LibreOffice -> PDF -> `pdftoppm`) after removing the title/logo text runs, then `lovable-assets create` each 1920x1080 JPG into `src/assets/divider-*.jpg.asset.json`.
- Update `src/components/slide/SectionDividerSlide.tsx`: `sectionName` stays the input; add an internal map from category name to asset URL. Keep the 1920x1080 fixed frame and `confidentialCopyrightLine` footer.
- `src/lib/slide-deck.ts`, `present.tsx`, and `exportSlidesPdf.ts` need no ordering changes; verify the export still preloads divider backgrounds before capture so no slide renders without its photo.
- Verify in the browser (Presenter view) and by exporting a PDF that all five dividers render with the photo and legible title.
