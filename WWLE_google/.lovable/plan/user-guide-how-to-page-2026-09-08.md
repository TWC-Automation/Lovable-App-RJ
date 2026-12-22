# User Guide & How-To Page

Add a plain-English help page with built-in animated demos that walk owners through every part of editing an initiative, plus small question-mark hints inside the editor that jump straight to the matching help topic.

## What the user gets

- A new **Help** tab in the top menu (question-mark icon), open to everyone.
- A left-hand topic menu (same sticky style as the home page pillar menu) with sections in the order people actually work: Getting started, Editing an initiative, Text formatting, Timing & Delayed, Methods, Next Actions, Current Results, KPI chart images, Saving your work, plus an Admin section shown only to admins.
- Each topic: one short plain-English paragraph, numbered steps, and a looping animated demo that shows the action happening (a moving cursor, a field filling in, a toggle flipping, a status icon being picked). No jargon — no "field", "component", "state"; instead "box", "button", "the row you are working on".
- Small circled question marks next to key areas in the initiative editor (Edit button, Timing, Methods, Next Actions, Current Results, KPI chart). Clicking one opens the Help page at that exact topic.
- A short "If something goes wrong" list at the bottom (nothing is saved until Save is clicked, the page warns before leaving with unsaved changes, why boxes look locked before pressing Edit).

## Animated demos

Each demo is a small self-contained mock — a simplified drawing of the real thing, not a screenshot — so it never goes stale. Animation is CSS keyframe based and loops, with a Play/Pause control and reduced-motion respected.

Demos to build:
1. Press Edit to unlock the page (boxes go from greyed to editable, buttons swap to Cancel/Save).
2. Bold / italic / underline using the small toolbar that appears over a text box.
3. Picking a date from the calendar for Timing, then flipping the Delayed switch so the date turns red.
4. Choosing a status icon (complete, on track, at risk, stopped) on a row.
5. Adding and removing a Methods row, and how rows renumber themselves.
6. Adding a Next Actions row with owner, timing and status.
7. Current Results: adding a bullet and indenting it into a sub-bullet.
8. KPI chart: dragging an image in, trimming the edges, the suggested title pop-up, asking AI for a cleaner version and giving feedback in the chat box.
9. Saving: the Save button, the confirmation message, and Cancel discarding changes.

Admin-only demos: creating a user, Lock & Advance to close a quarter, reverting a quarter, and the Builder (upload handwritten pages, review the flagged uncertain items, publish, download the template).

## Technical notes

- New route `src/routes/_authenticated/help.tsx` (`/help`) with its own `head()` title and description; topic deep links via hash anchors (`/help#timing`) since this is one long guide page, scrolled with the existing active-section pattern (`useActiveSection`, `useScrollProgress`).
- New folder `src/components/help/`: `HelpTopic.tsx` (heading + prose + steps + demo slot), `DemoFrame.tsx` (bordered stage, play/pause, `prefers-reduced-motion` guard), `HelpHint.tsx` (the question-mark link used in the editor), and one small file per demo under `src/components/help/demos/`.
- Animations use Tailwind utilities plus a handful of project keyframes added to `src/styles.css`; reuse `StatusIcon` and `BrandLogo` so demo visuals match the real site. No inline styles, no new dependencies.
- Admin section gated with the existing `useCurrentUser().isAdmin`.
- Help tab added to `src/components/AppHeader.tsx` next to Present.
- `HelpHint` instances added to `src/routes/_authenticated/initiative.$slug.tsx` and `src/components/kpi/KpiImageEditor.tsx` — presentation only, no change to saving or data logic.
- Tests: unit tests for the topic list/anchor helpers and a render test that the admin section is hidden for non-admins. README updated with a short Help page section.
