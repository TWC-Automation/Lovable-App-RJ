# Dark mode toggle + collapsible pillars on Home

## 1. Light/dark mode

The stylesheet already defines a full dark palette (`.dark` block in `src/styles.css`) and the `dark` variant — there is no way to turn it on yet. Add a theme switch:

- A sun/moon toggle button in the top menu, styled like the existing nav items, that flips between light and dark.
- The choice is remembered per browser, so it survives reloads and page navigation.
- Default follows the operating system preference until the user picks one explicitly.
- Slides (Present and PDF export) stay light/white as today — they are print artifacts and are not affected by the app theme.

## 2. Collapsible pillars

On the Home page, each pillar section header becomes a clickable toggle that expands or collapses its cards.

- Header row (icon + pillar name + count) is the click target, with a chevron on the right that rotates when open.
- All pillars start expanded; the open/closed state per pillar is remembered per browser.
- Clicking a pillar in the left sidebar expands that pillar (if collapsed) and scrolls to it.
- Keyboard accessible and screen-reader labelled.

## Technical detail

- New `src/lib/theme.ts` + `src/components/ThemeToggle.tsx`: read/write `localStorage` key `wpa-theme`, toggle the `dark` class on `document.documentElement`, fall back to `prefers-color-scheme`. Apply the class in an inline script in `src/routes/__root.tsx` head so there is no light flash before hydration; component state reads it after mount via a hydration-safe effect.
- `src/components/AppHeader.tsx`: render `<ThemeToggle />` at the right of the nav.
- `src/routes/_authenticated/index.tsx`: wrap each pillar body in `@/components/ui/collapsible` with the header as `CollapsibleTrigger`; collapsed-set state persisted in `localStorage` (`wpa-home-collapsed`). Sidebar links call a handler that removes the pillar from the collapsed set before the anchor scroll.
- Audit the dark palette on the Home hero, cards, badges, and editor screens; fix any hardcoded color utilities found (tokens only, no `bg-white`/`text-black`).
- Unit test the theme resolution helper and the collapse-state helper.
