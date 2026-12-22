# Landscape phone scrolling in Present mode

## What you'll see
On a phone turned sideways (a very short screen):
- **Present mode slide:** the slide shows at a readable size and the page scrolls down to show the rest of it, plus the bottom bar of slide numbers. It no longer shrinks into a thin strip.
- **Enlarged section view:** the whole enlarged view scrolls as one page: the title, the "Add side by side" buttons, then each section at full height. When two sections are shown, they stack one under the other. Nothing gets cut off below the screen edge.
- Computers, tablets, and phones held upright look the same as today.

## Technical details
- Use a short-screen query, `(max-height: 500px) and (orientation: landscape)`.
- `present.tsx`: on short screens, the outer container changes from a fixed `h-screen` to `min-h-dvh overflow-y-auto`. The slide area gets a minimum height (about `min-h-[85dvh]`) so `ScaledSlide` scales to the screen width instead of the tiny height.
- `SectionZoomOverlay.tsx`: when the screen is short, the overlay scrolls vertically (`overflow-y-auto`, top-aligned). The inner frame uses `h-auto` instead of a fixed `92dvh`, the panes stack, and each pane gets `min-h-[80dvh]` with its own scroll. Two new Tailwind variants handle this: `[@media(max-height:500px)]:` and `useIsShort()`.
- Verify with Playwright at 844×390 on a slide and in the enlarged view.
