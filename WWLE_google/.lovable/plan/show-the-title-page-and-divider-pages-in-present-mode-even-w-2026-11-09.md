# Show the title page and divider pages in Present mode even when there are no initiatives

## Why you can't see them
This copy of the site has no initiatives yet. When there are none, Present mode skips every slide and shows only "No initiatives yet." on a dark screen.

## What changes
- Present mode always opens on the title page ("TWC LE Wonderful Way", green Wonderful Company logo, green hearts, copyright line).
- The five pillar divider pages (Safety, Health & Wellness; Our People; Our Customers; Continuous Improvement; Philanthropy) always follow, even when a pillar has no initiatives.
- With no initiatives, the deck is the title page plus the five divider pages. Scorecards and initiative slides appear only once initiatives exist.
- PDF export follows the same rule.
- Afterwards I'll send screenshots of the title page and a divider page in Present mode.

## Technical details
- `buildDeckEntries` in `src/lib/slide-deck.ts` always emits the `cover` entry, then a `divider` entry for every pillar in order; summary and initiative entries only for pillars with initiatives.
- Add a unit test: empty initiative list gives one cover entry followed by five dividers in pillar order.
