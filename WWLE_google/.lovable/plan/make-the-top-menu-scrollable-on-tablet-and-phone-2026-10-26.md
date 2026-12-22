# Make the top menu scrollable on tablet and phone

## Problem
The menu row can scroll sideways, but the scrollbar is hidden and a mouse wheel only scrolls up and down. In the preview's tablet/mobile modes on a computer there is no way to move the row, so hidden tabs stay out of reach.

## Fix
- Add small left/right arrow buttons at the edges of the menu that show up only when there are more tabs that way. Clicking one slides the menu over.
- Make the mouse wheel scroll the menu sideways when the pointer is over it.
- Show a thin, subtle scrollbar under the menu on smaller screens.
- Touch swiping keeps working on real tablets and phones.
- On desktop, where everything fits, nothing changes: no arrows, no scrollbar.

## Technical details
- `src/components/AppHeader.tsx`: wrap `nav` in a `relative min-w-0 flex-1` container with a ref on the nav; track `canScrollLeft/Right` from `scrollLeft`/`scrollWidth`/`clientWidth` on scroll and through a `ResizeObserver`; render absolutely positioned ChevronLeft/ChevronRight buttons (bg-background fade, aria-labels) that call `scrollBy({ left: ±200, behavior: "smooth" })`.
- Native non-passive `wheel` listener: when `deltaY` dominates and the nav overflows, `preventDefault` and add it to `scrollLeft`.
- Replace hidden-scrollbar classes with `[scrollbar-width:thin]`; keep `justify-end` behavior through `ml-auto` on the inner row so the desktop layout matches today.
- Verify with Playwright at 834px and 390px: clicking the right arrow and using the wheel both reveal the last tabs.
