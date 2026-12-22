# Methods column order + Next Actions timing & status

## What changes

1. **Methods table** — the Status column moves to the far right, so the order becomes: Description, Owner, Timing, Status (delete button stays last). Applied in both the initiative edit page and the presentation slide.
2. **Next Actions table** — the "Due" heading is relabeled "Timing", and a Status column is added at the end, using the same status picker/icons as Methods.
3. **Presentation slides** — Next Actions currently render as bullets. Each bullet gains the matching status icon at the end of its line so the presented view mirrors the editor.

## Data handling

- Existing Next Actions have no status. They default to **On Track** and are stored on the next save; nothing existing is overwritten until an owner saves the initiative.
- The stored field behind "Timing" for next actions keeps its existing name (only the visible label changes), so no data migration or archive/quarter-snapshot rewrite is required.

## Technical notes

- `src/lib/initiatives/model.ts`: add `status: Status` to `NextAction`.
- `src/lib/initiatives/schema.ts`: add `status` to `nextActionSchema` with a default of `on_track` so older saved payloads and quarter snapshots still validate.
- `src/routes/_authenticated/initiative.$slug.tsx`: reorder Methods columns/cells; in Next Actions rename the header to "Timing", add a `CompactStatus` cell, and seed new rows with `status: "on_track"`.
- `src/components/slide/InitiativeSlide.tsx`: reorder the Methods header/cells; render `StatusIcon` per Next Action bullet.
- `src/components/slide/SectionSummarySlide.tsx`: unchanged sorting, still reads owner/due.
- Extend `src/lib/__tests__/schema.test.ts` to cover a next action without a status (defaults) and with an invalid status (rejected); run the existing vitest suite.
