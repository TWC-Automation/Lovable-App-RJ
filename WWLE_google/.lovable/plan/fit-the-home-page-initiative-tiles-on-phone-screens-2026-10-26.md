## Fit the Home page initiative tiles on phone screens

On a phone (393px wide), the Home page content is about 2px wider than the screen, so the right edge of every initiative tile is cut off. The fix is to make the tiles fit the screen exactly, not to add sideways scrolling. Tiles stay stacked one under another, and you scroll down to see them, as now.

Sideways scrolling would only reveal a 2px sliver, so I recommend fitting the tiles to the screen instead. If you really do want sideways scrolling, say so and I'll do that instead.

### Technical details (src/routes/_authenticated/index.tsx)
- The main layout grid at line 199 (`grid gap-10 lg:grid-cols-[220px_1fr]`) has no column set below `lg`. Its single column takes the content's minimum width, which is 395px and so overflows. Change it to `grid grid-cols-1 gap-10 lg:grid-cols-[220px_1fr]` and add `min-w-0` to the content column, so the column can shrink to fit the screen.
- Check that the section heading rows and long text lines inside the tiles wrap or truncate, rather than forcing the width.
- Check in the browser at 393px that the page is no wider than the screen and the tiles' right borders are visible. Also check that desktop is unchanged.
