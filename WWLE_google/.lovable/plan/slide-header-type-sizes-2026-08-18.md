# Slide header type sizes

Adjust only the text sizes in the left-column header of the initiative slide.

- Category pill label: 16px -> 26px
- Quarter label (e.g. Q3 2026): 16px -> 24px
- `SUBGROUP · #CODE` kicker: 14px -> 24px
- Initiative title: 48px -> 32px

Everything else (colors, spacing, layout, pill shape, footer, auto-fit behavior) stays as-is.

## Technical notes

- `src/components/slide/InitiativeSlide.tsx` only.
- Replace `text-base` with `text-[26px]` on the pill, `text-base` with `text-[24px]` on the quarter span, `text-sm` with `text-[24px]` on the kicker, and `text-5xl` with `text-[32px]` on the `<h1>`.
- These are fixed px sizes, so they remain outside the auto-fit density stepping, which continues to scale the section content below.
