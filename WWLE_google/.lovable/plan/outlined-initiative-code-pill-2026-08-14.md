# Outlined initiative code pill

Yes — the outline-to-fill pattern is a clean, standard "this is the item you're on" affordance, and it calms the card down versus the solid black block. One adjustment from a legibility standpoint: WPA green (#94C83D) is a light lime, so green text on white sits near 2:1 contrast and reads washed out at small badge size. The label needs to stay readable at a glance since the code is the thing people scan for.

## Recommended treatment
- Default: white pill, thin near-black outline, near-black bold text (same near-black already used for card text).
- Hover or keyboard focus on the tile: pill fills WPA green, outline becomes green, text turns white.
- Smooth ~150ms color transition, matching the card's existing lift and border hover.

This keeps the resting state quiet and high-contrast, and hover is unmistakable because the whole pill changes shape-of-color, not just a text tint.

If you'd rather keep green text at rest, I'd introduce a darker "deep green" token for text only (same hue, darker) so it passes contrast — say the word and I'll use that instead.

## Technical detail
- One change in `src/routes/_authenticated/index.tsx`, `InitiativeCard` pill span.
- Classes: `border border-foreground bg-card text-foreground transition-colors duration-150 group-hover:border-primary group-hover:bg-primary group-hover:text-badge-foreground` plus the same `group-focus-visible:` variants.
- No new tokens needed; `--foreground`, `--card`, `--primary`, `--badge-foreground` already exist in `src/styles.css`.
- Verify default and hover states with a headless browser screenshot.
