## Make the logo scroll with the top menu (tablet/phone)

On small screens the logo takes up most of the header, leaving almost no room for the tabs. The logo will move inside the scrolling strip, so it slides out of view when you swipe or use the arrows, and the tabs get the full width.

On desktop nothing changes: the logo stays on the left and the tabs on the right.

### Technical details (src/components/AppHeader.tsx)
- Move the logo `Link` from outside the scroll container into the scrolling `nav`, as the first item of the inner row.
- Below `lg`: inner row becomes `flex w-max items-center gap-1`, logo first, then tabs, so everything scrolls together.
- At `lg` and up: inner row takes full width (`lg:w-full lg:justify-between`) and the tabs sit in a `ml-auto` group, so the desktop layout looks the same.
- The arrow buttons and scroll tracking stay as they are; the logo just becomes part of the scrollable content.
- Check it in the browser at 393px, tablet and desktop widths.
