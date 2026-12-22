# Export button with 3 options (all users)

## What changes
The **Export** button in the top menu becomes a small dropdown with:
1. **Presentation (PDF)**: the same slide deck export as today, with its progress counter.
2. **Current quarter – Excel template**: the same file as "Template – Current initiatives > Excel" on the Builder page.
3. **Current quarter – PDF template**: the same file as "Template – Current initiatives > PDF" on the Builder page.

Every signed-in user can use it. The Builder page keeps its own template buttons, unchanged.

## Technical details
- Move the "current initiatives" sheet builder (fetchInitiatives + fetchPillarInfo + buildPillarSheets) into a shared helper `getCurrentTemplateSheets()` in `src/lib/template-sheet/`, so the Builder and the header use the same function and the files come out identical.
- `AppHeader.tsx`: wrap Export in the existing shadcn `DropdownMenu`. The template items call `exportTemplateSheetXlsx` / `exportTemplateSheetPdf` with base name `WPA-WW-Planning-Template`, and show a spinner and toast messages.
- No database or permission changes: all users can already read initiatives and pillar info.
- Add a unit test for `getCurrentTemplateSheets` (mocked fetchers, checks it groups by pillar the same way). Run the full test suite, then check the dropdown in the browser.
