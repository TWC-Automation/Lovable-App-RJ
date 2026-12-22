# Hide Excel template export for non-admins

## What changes
- **Export** menu: the "Current quarter – Excel template" option shows only for Admins.
- Regular users keep two options: the presentation and the PDF template.
- The Builder page (admin-only) is unchanged.

## Technical details
- In `src/components/AppHeader.tsx`, wrap the Excel `DropdownMenuItem` in `isAdmin && (...)` (already available from `useCurrentUser`).
- Exports run in the browser from data users can already read, so this is a menu-visibility restriction, not a data-security barrier.
- Verify in the browser as admin (3 options); type check.
