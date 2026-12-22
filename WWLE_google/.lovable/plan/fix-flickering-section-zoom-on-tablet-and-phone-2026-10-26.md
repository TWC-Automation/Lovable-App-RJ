# Fix flickering section zoom on tablet and phone

## Problem
In Present mode, tapping a section (Background/Goal, Methods, Next Actions, Current Results) opens an enlarged view that shrinks text to fit. On narrow screens the shrink changes the content width, which re-wraps the text, which triggers another resize, so the text flips between small and large endlessly.

## Change
On tablet and phone widths (under 1024px), stop auto-shrinking. The enlarged section shows at a readable fixed size and the white box scrolls (up/down, and sideways for wide tables) when it doesn't fit. Desktop keeps today's fit-to-screen behavior.

## Technical details
- `src/components/slide/SectionZoomOverlay.tsx`:
  - Detect small screens via `matchMedia("(max-width: 1023px)")` (tracked in state, updated on change).
  - Small screens: scale fixed at 1, no ResizeObserver, box uses `overflow-auto` with touch scrolling, font size ~18px, smaller padding/heading, overlay size `h-[92dvh] w-[94vw]`, close button made compact so it doesn't cover the heading.
  - Desktop: also guard the ResizeObserver against loops by observing only height changes (store last measured height, skip if unchanged), so the same flicker can't happen on resized desktop windows.
- Verify with Playwright at 393x852 and 820x1180: open a slide, tap a section, take two screenshots ~1s apart to confirm no flicker and that the box scrolls; check 1920x1080 still fits.
- Run existing Vitest suite.
