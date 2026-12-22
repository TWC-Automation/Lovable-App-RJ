# Tablet/mobile header and Leader fixes

## 1. Scrollable top menu
- On tablet and phone, the menu tabs (Home, Export, Present, Help, Admin, theme, sign out) sit in a row you can swipe left/right, so no tab disappears.
- The logo keeps its full size and never squeezes; the menu takes the remaining space and scrolls.
- On desktop the header looks exactly as today.

## 2. Leader line on the initiative page
- The "Leader:" label and its box stay together on one line and never cover the text before them.
- On phones, "Last updated ... by ..." drops to its own line under the leader.

## Technical details
- `src/components/AppHeader.tsx`: logo `Link` gets `shrink-0`; container `gap-4 px-4 sm:px-6`; `nav` becomes `min-w-0 flex-1 justify-end overflow-x-auto whitespace-nowrap` with nav items `shrink-0`; hide scrollbar visually.
- `src/routes/_authenticated/initiative.$slug.tsx`: wrap label + `LeaderInput` in a `flex min-w-0 items-center gap-2` group; LeaderInput `min-w-0 max-w-full`; "Last updated" span `basis-full sm:basis-auto sm:ml-3`.
- Verify with Playwright at 390px and 820px, signed in.
