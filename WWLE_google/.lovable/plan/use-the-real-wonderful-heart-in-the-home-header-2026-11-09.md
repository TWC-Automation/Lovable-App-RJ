# Use the real Wonderful heart in the home header

## What changes
- Replace the hand-drawn heart in the home page green header with the exact heart that stands in for the "o" in "Wonderful" in The Wonderful Company logo you provided. The shape is copied straight from the logo file, not traced or redrawn.
- Keep the open centre: the heart shows as a thick dark green (#046A38) outline with no filled middle, just like the version you liked.
- Move it down a little so it sits like the one you circled: right edge cut off, top lobes just under the top edge, the bottom point running off the bottom of the green band.
- Everything else in the header (green fade, white title, owner search, status boxes) stays the same.

## How it will be done
1. Open the logo file and find the heart that replaces the "o" in "Wonderful". It is one shape inside the file.
2. Copy that exact outline into the header heart, sized up so it stays sharp.
3. If the logo's heart is a solid shape, make the open centre by drawing a smaller copy of the same outline inside it and cutting it out. That keeps the logo's curves and gives an even border all the way round.
4. Move it down and check it against your circled picture on desktop, tablet and phone, plus dark mode.
5. Send you a screenshot of the result.

## Technical details
- Source: `src/assets/won-company-4c-sm.svg.asset.json` (TWC 4-colour logo). Find the heart path by its bounding box at the "o" position, then copy its `d` data and viewBox into `src/components/brand/hero-heart.tsx`.
- Open centre: use `fill-rule="evenodd"` with an inner copy scaled around the shape's centre, or a mask. Never hand-edit the curves.
- Positioning: adjust the top offset and height in `hero-heart.tsx` only. Nothing changes in `src/routes/_authenticated/index.tsx` or `src/styles.css`.
