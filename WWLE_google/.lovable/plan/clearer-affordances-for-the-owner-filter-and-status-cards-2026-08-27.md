# Clearer affordances for the owner filter and status cards

Two small copy/affordance changes on the home dashboard hero.

## 1. Owner filter button (green highlight)

Current unfiltered label: `Showing all initiatives · Find mine`. The trailing
"Find mine" reads like a status, not an action, and it doesn't say the control
searches by person.

Recommended wording (executive-clear, action-first):

- Button, unfiltered: `All owners` + a muted `Search by name` hint
- Button, filtered: unchanged (`Showing <Name>'s initiatives` + count)
- Popover search placeholder: `Search by owner name…` (currently `Type your name…`,
  which wrongly implies you can only find yourself)

Alternates if preferred: `Filter by owner · Search by name`, or `All owners —
find yours`.

## 2. Status cards (yellow line)

Rather than a sentence of instructions under the cards, make the cards look and
feel clickable, plus one short label:

- Add a single quiet helper line directly above the four cards:
  `Click a status to filter` (small, uppercase kicker style, muted).
- Reinforce the affordance on the cards themselves: `cursor-pointer`, a subtle
  lift/border-tint on hover, and when a filter is active the card shows a small
  `×` affordance meaning "click again to clear".
- Keep the existing "Show all statuses" chip that appears when filtered.

This combination is standard practice: the words teach it once, the hover state
teaches it every time after. Tooltips alone were considered and rejected —
they're invisible on touch and to first-time viewers in a presentation setting.

## Technical notes

- `src/components/OwnerFilter.tsx`: label text and `CommandInput` placeholder
  only; also update `aria-label` to `Filter by owner — search by name`.
- `src/routes/_authenticated/index.tsx`: add the helper kicker above the status
  grid, add hover/cursor classes and the active-state clear glyph to the status
  buttons. No filtering logic changes.
- No data, schema, or business-logic changes; presentation only.
