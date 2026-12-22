# Initiative code pill: black default, green on card hover

Yes — this works cleanly since the card is already a `group` hover container.

## Behavior
- Default: pill has a black (foreground token) background with white text.
- Hover anywhere on the card tile: pill background transitions to WPA green, text stays white.
- Same on keyboard focus of the card, so it is not mouse-only.
- Smooth color transition (~150ms) to match the existing card lift/border hover.

## Technical detail
- One change in `src/routes/_authenticated/index.tsx`, `InitiativeCard`.
- Pill classes: `bg-foreground text-badge-foreground transition-colors group-hover:bg-primary group-focus-visible:bg-primary`.
- No new tokens needed; `--badge-foreground` (white) and `--primary` (WPA green) already exist in `src/styles.css`.
- Verify with a headless browser screenshot in both default and hover state.
