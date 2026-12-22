# Mobile/tablet fixes for the initiative edit page

## 1. Side-scrolling Methods and Next Actions tables
- Wrap each table in a horizontal scroll container (`overflow-x-auto`).
- Give each table a minimum width (about 900px) below the large-screen breakpoint, so on tablet and phone the columns keep a usable size and the user swipes left/right to reach Owner, Timing, Status and the delete button.
- On desktop (lg and up) the table stays full width exactly as today, with no scrollbar.

## 2. Mobile-friendly top section
- On phones, stack the header: title, leader, last-updated, then the Overall Status box underneath at full width (instead of side by side, which caused the overlap).
- From tablet width up, keep the current side-by-side layout.
- Let the Leader / "Last updated" line wrap onto a second line on small screens.
- Slightly smaller title text and page padding on phones.
- Let the Overall Status options wrap if the row is too wide.

## Technical details
- File: `src/routes/_authenticated/initiative.$slug.tsx` only.
- Tables: `<div className="-mx-2 overflow-x-auto px-2">` + `min-w-[900px] lg:min-w-0` on both `<table>`.
- Header: `flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between`; status box `w-full sm:w-auto`; leader row `flex-wrap`; title `text-2xl sm:text-3xl`; container `px-4 sm:px-6`.
- Verify with Playwright at 390px (phone) and 820px (tablet) widths, signed in, in edit mode.
