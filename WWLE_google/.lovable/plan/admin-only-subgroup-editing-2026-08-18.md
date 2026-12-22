# Admin-only subgroup editing

Today an initiative's subgroup is fixed at creation and shown read-only in the detail header (`Pillar · Subgroup · #Code`). Admins need a way to move an initiative to a different subgroup, since the subgroup drives dashboard grouping, slide ordering, and the derived code (SHW-O, OC-GB, ...).

## What changes

- On the initiative detail page, when an **admin** enters edit mode, the subgroup in the header becomes a dropdown.
- Options are the defined subgroups for that pillar, plus:
  - "None" for pillars with no subgroups (Our People, Philanthropy)
  - "Other…" which reveals a text field for a new subgroup name
- Non-admin owners see the subgroup exactly as today: plain read-only text, even in edit mode.
- Changing the subgroup is saved with the rest of the edit on Save; canceling discards it.
- A short helper note under the field: changing the subgroup changes the initiative's code and where it appears on the dashboard and in the presentation.

## Rules

- Subgroup names are trimmed, max 120 chars, and free text is allowed only through "Other…".
- New/custom subgroups sort after the pillar's defined subgroups (existing behavior for unknown subgroups) and map to that pillar's default code.
- Code numbering stays derived from list order, so numbers renumber automatically after a move.
- Server-side enforcement: the save function rejects a subgroup change unless the caller has the admin role. Hiding the control in the UI is not the security boundary.

## Technical notes

- `src/lib/initiatives/schema.ts`: add `subgroup: z.string().trim().max(120)` to `initiativeUpdateSchema`.
- `src/lib/initiatives/save.functions.ts`: before the update, read the current row's `subgroup`; if it differs from the incoming value, verify the caller is an admin (query `user_roles` for `role = 'admin'` via `context.supabase`, same pattern as `adminUsers.functions.ts`) and throw a generic "Only site admins can change the subgroup." otherwise. Include `subgroup` in the update payload.
- `src/lib/initiatives/service.ts`: no mapping change needed; `subgroup` already flows both ways once it is in the update payload.
- `src/routes/_authenticated/initiative.$slug.tsx`: use `useCurrentUser()` for `isAdmin`; replace the static `{v.subgroup}` in the kicker with a `SubgroupPicker` (select + conditional "Other" input) rendered only when `isEditing && isAdmin`, wired through the existing `patchDraft`.
- Subgroup option list comes from `CATEGORIES[...].subgroupOrder` in `src/lib/initiatives/model.ts`; union it with the initiative's current subgroup so an existing custom value is preselected.
- No database migration required — the `subgroup` column already exists.

## Tests

- `src/lib/__tests__/schema.test.ts`: subgroup accepted, over-long subgroup rejected.
- Verify in the browser as an admin: change subgroup, save, confirm the dashboard grouping and the code pill update.
