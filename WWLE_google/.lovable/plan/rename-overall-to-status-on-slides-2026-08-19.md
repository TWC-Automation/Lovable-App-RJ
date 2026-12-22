# Rename "Overall" to "Status" on slides

In the initiative slide status block (right of the KPI chart), the label under the status icon changes from `Overall` to `STATUS`. It keeps the same styling: small, bold, uppercase, letter-spaced, neutral gray.

Applies to both Present mode and the PDF export, since they share the same component.

## Technical notes

- `src/components/slide/InitiativeSlide.tsx` only: replace the `Overall` text node with `Status` (rendered uppercase by the existing `uppercase` class).
- No other labels, sizes, colors, or layout change.
