# Make Present-mode next/back arrows visible on white slides

## Problem
On tablet and phone, the slide fills the screen edge to edge, so the faint white arrows sit on top of the white slide and disappear.

## Fix
Give both arrows a solid round backdrop so they show up on any slide colour:
- Dark semi-transparent circle behind each arrow (dark grey, slightly see-through) with a soft shadow.
- Arrow icon fully white instead of faded.
- Slightly smaller arrows on phones/tablets (about 36px instead of 56px) so they cover less of the slide; computer size unchanged.
- Hover still brightens the circle; disabled arrow (first/last slide) still fades out.

## Technical details
- File: `src/routes/_authenticated/present.tsx`, the two absolute-positioned prev/next buttons.
- Replace `text-white/60 hover:bg-white/10` with token-based classes, e.g. `bg-foreground/60 text-background shadow-lg backdrop-blur-sm hover:bg-foreground/80`, applied on all sizes (keeps desktop look consistent).
- Icon sizing via classes: `h-9 w-9 lg:h-14 lg:w-14` instead of the fixed `size={56}`.
- Verify with Playwright at 834x892 and a phone size on a white initiative slide.
