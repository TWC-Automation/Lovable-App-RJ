# Leave Sign Offs blank in the Builder

Sign offs are handwritten signatures, so the AI should stop trying to read them.

## Changes

- Intake prompt (`src/lib/initiative-intake-prompt.ts`): remove Sign Offs from the field
  instructions and from the JSON response shape, and instruct the model never to return it.
  Keep the schema field optional so a stray value from the model does not break parsing.
- Draft mapping (`src/lib/initiativeIntake.ts`): always set `signOffs` to an empty field,
  and drop it from the uncertainty checks so it can never block publishing.
- Review card (`src/components/intake/IntakeDraftCard.tsx`): remove the "Sign offs" editor
  from the method rows in the Builder review step.

## Not changing

- The Sign Offs column stays in the PDF and Excel template exports (blank, for hand signing).
- The Sign Offs field stays editable on the normal initiative page.

## Verification

Run the existing test suite and typecheck; update the intake tests that assert on `signOffs`.
