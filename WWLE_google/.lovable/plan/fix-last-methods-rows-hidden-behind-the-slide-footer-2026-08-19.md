# Fix: last Methods rows hidden behind the slide footer

## What's happening

The slide auto-fit math is off by the body's top padding, so it thinks it has more
room than it really does. On the slide you sent:

- Available height it computes: 996px (1080 - 12px green stripe - 72px assumed footer)
- Where the body actually starts: 52px down (12px stripe + 40px top padding)
- Measured body height: 985px, so the body really ends at 1037px

The real footer bar starts around 1024px, so the bottom ~13px of the body sits
underneath it — which is exactly the bottom row(s) of the Methods table. The fit
hook reports "settled" because by its own math everything fit.

## The fix

1. Measure the body's true top offset inside the slide (stripe + padding) instead of
   only the wrapper's offset, so the available height reflects where content starts.
2. Use the footer's actual rendered height rather than a hard-coded 72px.
3. Reserve a small bottom gutter (~16px) so the last table row never butts against
   the footer.
4. Keep the existing behaviour otherwise: step body type 22 -> 16px, then
   proportional shrink; still applies in Present, preview, and PDF export.

Result: dense slides step down one more density level when needed, and every
Methods / Next Actions row stays visible.

## Technical notes

- `src/hooks/useFitScale.ts`: replace `outer.offsetTop` with the inner element's
  offset relative to the slide root (`inner.getBoundingClientRect().top -
  slideRect.top`, normalised for any parent CSS scale), accept a measured footer
  height, and subtract a `bottomGutter` constant.
- `src/components/slide/InitiativeSlide.tsx`: pass a ref to the slide root and the
  footer so the hook can measure both; no layout/visual changes otherwise.
- Verify by re-rendering slide 27 in Present and confirming the body's bottom edge
  sits above the footer with all Methods rows rendered.
