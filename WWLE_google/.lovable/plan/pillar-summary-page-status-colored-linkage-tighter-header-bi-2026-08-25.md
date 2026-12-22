# Pillar summary page: status-colored linkage, tighter header, bigger type

## What changes

1. **Link colors follow status, not a rotating palette**
   - Flagged initiatives whose status is At Risk (blue triangle) get shades of blue; Stopped (red X) get shades of red.
   - Multiple flagged initiatives of the same status get progressively different shades of that same hue, so each pair is still distinguishable.
   - Rails, row tints and the right-column blocks all use that status-derived shade — left row and right block stay visually tethered.

2. **Letter badges removed**
   - The A / B / C squares disappear from both columns.
   - The left row keeps its colored rail, tint and a short pointer (e.g. "2 flagged methods") in the pair color; the right block keeps the matching rail and tint. No letters anywhere.

3. **Right-column titles become bold black, mixed case**
   - "REDUCE PSIFS WITHIN ROLLING STOCK BY 50%" renders as the stored title in bold black, normal capitalization.
   - The initiative code stays as a small muted label before it; only the title changes.

4. **Header compressed**
   - The AI sub-headline sentence under the pillar name is removed.
   - The initiative count and the four status counts move up onto the same line as the bold pillar title (right-aligned), freeing a full text block of vertical space for the two content columns.

5. **Status counts centered**
   - Each count becomes a centered stack: icon + number on one line, centered over the label ("Complete", "On Track", "At Risk", "Stopped"), matching the second screenshot.

6. **Maximize font size to fill the slide**
   - Today the fit logic only ever shrinks from 22px down. It gains an upward direction: it starts from a larger ceiling and steps down only as needed, so a sparse pillar renders large instead of leaving a big white gap at the bottom.
   - Dense pillars behave exactly as now (step down, then proportional scale) so nothing is ever clipped.

## Technical notes

- `src/lib/pillarSummary.ts`: replace `pairColorForIndex`/`markerForIndex` usage with a status-keyed shade picker (blue ramp for `at_risk`, red ramp for `stopped`), indexed per status occurrence. `collectFlaggedMethods` keeps returning `color`; `marker` is dropped from the group and from `flaggedMarkerIndex` (renamed payload: `{ count, color }`).
- `src/components/slide/SectionSummarySlide.tsx`: delete `LinkBadge`; move the counts block into the title row and restructure each count as a centered column; drop the `headline` paragraph and its loading/error states; right-column heading line renders code (muted, small) + title (bold black, no uppercase).
- `src/hooks/useFitScale.ts`: extend the density ladder upward (e.g. 34 → 16) and accept an optional starting/max size so other slides keep 22px as their ceiling while the pillar summary starts at the larger ceiling. Convergence logic and the bottom gutter are unchanged.
- `src/lib/__tests__/pillarSummary.test.ts`: update marker assertions and add cases for blue/red shade assignment by status.
- `README.md`: update the description of the pairing system.

No data model, backend or business-logic changes.
