# Home tiles show the Background statement

## What changes

On the home page initiative tiles, the paragraph under the title currently shows the initiative's Current Results text. Replace it with the initiative's Background statement, keeping the same placement, small muted styling, and 3-line clamp.

Nothing else on the tile changes: code badge, status icon, title, leader, and "Updated by" line stay as they are.

If an initiative has no Background text yet, the tile simply shows no paragraph (no placeholder text).

## Technical detail

- `src/routes/_authenticated/index.tsx`, `InitiativeCard`: render `initiative.background` instead of `initiative.currentResults`, guarded so an empty value renders nothing.
- Background is stored with the same inline rich-text markup as other fields, so render it as plain text with markup stripped for the tile preview, consistent with how the current one-line preview behaves.
- No data, schema, service, or status-filter changes.
