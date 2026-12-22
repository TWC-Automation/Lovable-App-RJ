# Make "Close" on enlarged sections behave like Esc in the archived-quarter viewer

## Problem
In the archived-quarter viewer, the enlarged KPI (and enlarged section) view is drawn outside the quarter viewer window. Clicking its Close button (or the dark backdrop) counts as a "click outside" the quarter viewer, so the viewer closes too. Esc doesn't trigger that, which is why it behaves correctly.

## Fix
- Tag the enlarged KPI view and enlarged section view with a marker attribute (e.g. `data-zoom-overlay`).
- In the archived-quarter viewer (`ArchiveReviewDialog`), ignore "click outside" events whose target is inside a marked enlarged view (`onPointerDownOutside` / `onInteractOutside` → `preventDefault`).
- Apply the same guard to the Builder's draft preview dialog, which shows slides the same way.

Result: Close and backdrop clicks return to the quarter's slides, exactly like Esc. Present mode is unchanged.

## Verification
Open Quarter management, view Q3, enlarge a KPI, click Close — the quarter slides should still be showing. Repeat with an enlarged Methods section.
