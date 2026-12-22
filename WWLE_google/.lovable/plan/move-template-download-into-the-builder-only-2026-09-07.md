# Move Template download into the Builder only

## Goal
The Template (PDF/Excel) download should be available only on the admin Initiative Builder page, not in the top header of the app.

## Changes
1. **Top header** (`src/components/AppHeader.tsx`)
   - Remove the "Template" menu and its supporting imports/data fetches (`TemplateSheetMenu`, `fetchInitiatives`, `fetchPillarInfo`, `buildPillarSheets`, `pillarInfoMap`) if unused elsewhere in the file.
   - Leave Home / Export / Present navigation untouched.

2. **Builder page** (`src/routes/_authenticated/admin/initiative-builder.tsx`)
   - Keep the existing draft template download in the review step.
   - Add a second template action on the Builder page for the current live initiatives, using the same logic removed from the header, so nothing is lost. Two clearly labelled options: "Template – Drafts" and "Template – Current initiatives".

3. Update the README section describing where the template download lives.

## Verification
- Typecheck and run the existing test suite.
- Confirm the header no longer shows Template and both Builder downloads produce a file.
