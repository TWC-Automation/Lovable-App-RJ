# Fix PDF slide duplication and order

## Confirmed cause

The PDF exporter renders slides through three reusable React lanes. After a lane has rendered once, `waitForMount()` accepts that lane’s existing first child immediately, before React has committed the newly requested slide. The capture can therefore reuse the previous slide from each lane, which explains why the first three slides are duplicated and why the remaining PDF sequence no longer matches Presenter.

Presenter and export also construct their deck entries separately. Their logic currently looks equivalent, but keeping two builders allows their order to drift again.

## Changes

1. **Make each export capture wait for the requested slide**
   - Give every rendered export entry a stable capture identifier.
   - Update the lane wait logic to return only after the DOM contains that requested identifier, rather than accepting any existing child.
   - Keep the existing three-lane parallel export performance and capture lock.

2. **Use one deck-order source for Presenter and PDF**
   - Extract the cover, pillar divider, summary, and subgroup-aware initiative sequence into a shared deck-entry builder.
   - Have both Presenter and PDF export consume that exact ordered list.
   - Preserve the intended sequence: cover; Safety divider; Safety summary; Safety initiatives in Home order; then each remaining pillar in the same pattern.

3. **Add regression coverage**
   - Unit-test the complete deck sequence, including the cover and subgroup ordering.
   - Add a focused test for export lane synchronization so a reused lane cannot resolve with its previous slide.
   - Run the relevant tests, full existing test suite, and linter.

4. **Verify the real output**
   - Export a PDF in the browser and compare its page sequence against Presenter.
   - Confirm pages 1–3 appear exactly once and that the initiative order remains identical through the final page.

## Documentation

Add a concise comment beside the lane synchronization logic explaining why waiting for the requested capture identifier is required when React roots are reused.