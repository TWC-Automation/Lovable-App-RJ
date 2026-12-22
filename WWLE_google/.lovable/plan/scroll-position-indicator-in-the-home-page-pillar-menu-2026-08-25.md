# Scroll position indicator in the home page pillar menu

The left pillar menu currently only highlights on hover, so nothing shows where the reader is on the page. Add two complementary signals in different visual registers.

## Behavior

**1. Active pillar (primary signal — snaps)**
- The pillar whose section occupies the top region of the viewport is marked active: green left border, foreground bold text, green-tinted count badge, `aria-current`.
- Exactly one pillar is active at a time. Near the page bottom the last visible pillar stays active. Nothing is active while the hero is in view.
- Clicking a link still jumps and expands the section as today; the highlight follows immediately.
- Collapsed pillars still register, since the heading stays in the DOM.
- Owner filtering already hides empty pillars; hidden ones are never active.

**2. Progress rail (secondary signal — glides)**
- The existing thin left border of the menu doubles as a vertical progress bar: a green fill grows from the top proportional to how far the reader has scrolled through the pillar content area.
- Deliberately quiet — 2px, low-emphasis green — so it never competes with the big green section headings or the active item.
- Smooth and continuous, unlike the snapping active highlight. Respects `prefers-reduced-motion` by skipping the transition (the fill still tracks position).

Explicitly not doing: a sliding pill that animates the highlight itself, or multi-item dimming gradients — both compete with the section headings on this dense page.

## Technical notes

- `src/lib/activeSection.ts`: pure helper `pickActiveSectionId(entries, orderedIds)` choosing the topmost intersecting section, plus `scrollProgress(scrollTop, containerTop, containerHeight, viewportHeight)` returning a 0–1 clamped ratio.
- `src/hooks/useActiveSection.ts`: `IntersectionObserver` over the section ids (`rootMargin` biased to the top ~35% of the viewport, multiple thresholds), returning the active id; falls back to the last id at page bottom. Client-only via `useEffect`; SSR renders with no active id; observer cleaned up and re-subscribed when the id list changes.
- `src/hooks/useScrollProgress.ts`: `requestAnimationFrame`-throttled scroll/resize listener over a `ref` to the pillar content column, returning the 0–1 ratio from the helper above.
- `src/routes/_authenticated/index.tsx`: pass visible `CATEGORIES` ids to the hooks, apply active classes with `cn(...)`, and render the progress fill as an absolutely positioned element inside the `nav` rail (`aria-hidden`).
- Unit tests in `src/lib/__tests__/activeSection.test.ts` covering both helpers (topmost entry wins, none intersecting, progress clamped at 0 and 1).
- Presentation-only; no data or backend changes.
