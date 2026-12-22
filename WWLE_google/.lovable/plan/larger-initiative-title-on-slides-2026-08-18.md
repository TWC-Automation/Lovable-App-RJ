# Larger initiative title on slides

Increase the initiative title in the slide header from 32px to 38px.

## Technical notes

- `src/components/slide/InitiativeSlide.tsx` line 60: `text-[32px]` -> `text-[38px]` on the title `<h1>`.
- No other header sizes change (category pill 26px, quarter 24px, subgroup kicker 24px stay as-is).
- The existing auto-fit scaling still shrinks the slide body when content is dense, so nothing gets cut off.
