# Make the initiative code the primary identifier on home page cards

## Recommendation

Promote the code (`SHW-O #1`) to its own line above the title, rendered as a compact
badge. Users scan these cards looking for a code, not prose — so the code should be the
first fixed-position element the eye lands on, in a consistent slot on every card. Today
it is fused into a wrapping sentence, so its position shifts card to card and the eye has
to read to find it.

Why a badge rather than just bold green text: a filled shape reads as an identifier/label
(like a part number or ticket ID), separates cleanly from the title, and stays legible at
a glance across a dense grid. Green-on-white bold text alone competes with the pillar
kicker headings that already use WPA green.

## The change (home page cards)

```text
┌──────────────────────────────────────────┐
│  ┌─────────────┐                    △    │   <- code badge, own line, top-left
│  │  SHW-O #1   │                         │      status icon stays top-right
│  └─────────────┘                         │
│  Reduce PSIFs Within Rolling Stock by    │   <- title, plain, no code prefix
│  50%                                     │
│                                          │
│  18 PSIF's so far. 36% reduction in …    │
│  ──────────────────────────────────────  │
│  Jack M                Updated 2026-06-30│
└──────────────────────────────────────────┘
```

- Badge: WPA green background, white bold text, tabular/mono-ish tracking, small radius,
  uppercase, ~13px. Sits on its own row with the status icon opposite it.
- Title: same size/weight as today, but no longer carries the `code #n:` prefix.
- Everything else on the card is untouched.

## Scope

Home page cards only (both the plain grid and the subgroup-grouped grid). Detail page and
presentation slides stay as they are unless you want them matched too — say the word and
I'll extend it.

## Technical notes

- Single file: `src/routes/_authenticated/index.tsx`. The card markup is duplicated in two
  branches (ungrouped grid and per-subgroup grid); extract a small `InitiativeCard`
  component in that file so the badge is defined once.
- Colors via existing semantic tokens (`bg-primary` / `text-primary-foreground`); no new
  hardcoded hex.
- `code` and `codeNumber` already come from `assignCodes()` in
  `src/lib/initiatives/model.ts` — no data or model changes.
