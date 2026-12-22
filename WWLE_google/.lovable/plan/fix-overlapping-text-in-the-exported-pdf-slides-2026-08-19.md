# Fix overlapping text in the exported PDF slides

## What the two examples show

- Status block: the leader's name ("Jack") and the small "LEADER" label are drawn on
  top of each other, even though on screen they are two stacked lines with a gap.
- Slide 34 (Philanthropy #1): the initiative title wraps to a second line and the
  green "BACKGROUND" heading is drawn over that second line.

Both are the same failure: an element that should size itself to its text keeps a
fixed pixel height in the captured image, so its real (taller) text spills over the
element below it. The slides themselves are correct — this only happens in the
capture step of the export, so no visual/design changes are planned.

## Likely cause (to confirm first)

The capture library clones each slide and copies *resolved* computed styles onto
every cloned node, including an explicit `height`. Inside the capture the text is
re-laid out (fonts and the injected stylesheet apply again), and any block whose
text now needs slightly more room — a wrapped title, a name rendered at
`calc(0.85em + 8px)` — overflows the copied fixed height and lands on its sibling.

Because the diagnosis is inferred from the two screenshots, step 1 below is to prove
it before changing the export.

## Plan

1. Reproduce headlessly: run the export path for the Philanthropy #1 slide and one
   slide with a long leader name, save the captured JPEGs, and dump the cloned
   node's inline styles for the title, the leader name, and the status block. Confirm
   fixed `height` values (and any wrapping difference) are what cause the overlap.
2. Fix the cause: in the injected export stylesheet, neutralize the copied fixed
   heights for auto-sizing text containers so the app's own CSS drives layout again
   (the clone already carries the real Tailwind rules and inlined fonts). Elements
   that legitimately need fixed sizing (the green stripe, footer bar, KPI image, the
   scaled body wrapper) stay untouched.
3. Make the leader/status text metrics deterministic: replace the `calc(0.85em + 8px)`
   font size on the leader name with a resolved px size and give it an explicit
   line-height, so the captured line box matches the measured one.
4. Verify: export the full deck, then inspect the status block on several slides and
   slide 34 to confirm no text overlaps and nothing else shifted. Compare a couple of
   pages against Present mode.

## Technical notes

- `src/lib/exportStyles.ts`: add the corrective rules appended to `captureCss`
  (scoped to the export clone, `height: auto !important` for text blocks only).
- `src/lib/exportSlidesPdf.ts`: no structural change expected beyond passing the
  extra CSS; keep the existing frozen-clone, capture-lock and fit-wait logic.
- `src/components/slide/InitiativeSlide.tsx`: leader name font size/line-height only.
- Repro script under `/tmp/browser/`, not committed.
