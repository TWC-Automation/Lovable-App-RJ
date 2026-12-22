# Red timing text option

## What changes

In the initiative editor, each row of **Methods** and **Next Actions** gets a small red toggle button next to its Timing field. Clicking it flips that row's Timing text between normal and red; clicking again reverts. The toggle only appears/works in edit mode, and like all other edits it only persists when Save is clicked.

The red styling carries through everywhere the Timing value is shown: the initiative page, Present mode slides, and the PDF export.

Rows with no flag set stay normal color, so nothing existing changes appearance until an owner marks a row.

## Behavior details

- Toggle is a compact button showing a red "A" (or red dot) with a pressed/outlined state when active, placed immediately right of the Timing input in the same cell.
- Timing text renders in the destructive/red design token — not a hardcoded hex — so it works in light and dark mode and in the exported PDF.
- Next Actions on the section summary slide keep their current styling (owner · timing there is a condensed roll-up); say the word if you want red applied there too.

## Technical notes

- `src/lib/initiatives/model.ts`: add optional `timingAlert?: boolean` to `MethodRow` and `NextAction`.
- `src/lib/initiatives/schema.ts`: add `timingAlert: z.boolean().optional()` to `methodSchema` and `nextActionSchema` so older saved payloads and quarter snapshots still validate. Existing save server fn already passes the whole rows through, so no change to `save.functions.ts`.
- `src/routes/_authenticated/initiative.$slug.tsx`: add a `TimingAlertToggle` button next to the Timing `CellInput` in both tables, wired to `updateMethod` / `updateAction`; apply a red text class to the input when the flag is on.
- `src/components/slide/InitiativeSlide.tsx`: apply the red class to the Methods `m.timing` and Next Actions `n.due` cells when the flag is on. The PDF export captures the same DOM, so it inherits this.
- Extend `src/lib/__tests__/schema.test.ts`: a row without `timingAlert` validates, a row with `timingAlert: true` validates, and a non-boolean value is rejected. Run the vitest suite.
