# Trim the green rows, sharpen the blue and red ones

## Problem

Every initiative row on the pillar scorecard carries a two- or three-line progress paragraph, green rows included. The page reads as a wall of text, so the At Risk (blue) and Stopped (red) messages that actually need leadership attention don't stand out.

## Approach

Keep the current two-column layout, header band, counts, and left/right pairing. Change only how much text each row is allowed.

1. Green rows (On Track, Complete)
   - Show the title line only: status icon, bold title, and the small meta line (code, status label, leader).
   - Drop the progress paragraph entirely for these rows, and tighten the row padding since there is one line instead of three.

2. Blue and red rows (At Risk, Stopped)
   - Keep the emphasis they have now and give them the detail: one attention line stating what is off track and what happens next, plus the "Ask:" line when leadership support is named.
   - Keep a short context line (max 2 lines) from progress/current results so the attention line has grounding, rendered lighter than the attention line so the hierarchy reads at a glance.

3. Right column (Areas Requiring Attention)
   - Unchanged in structure. Method descriptions clamp to 2 lines instead of 3 so each flagged block reads as a crisp bullet.

4. AI narrative guidance
   - Ask the model for narrative only where it matters: exception initiatives get a tighter attention summary (about 25 words) written as issue plus next step; non-exception initiatives need no progress prose.
   - Progress/attention/support word ceilings drop from 45 to 25 so the model stops padding.

With the green rows collapsed, the fit sweep has more vertical room, so the surviving text renders at a larger font size.

## Technical notes

- `src/components/slide/SectionSummarySlide.tsx`: render the progress paragraph only when `isException(initiative.overallStatus)`; clamp it to 2 lines; keep attention/support paragraphs for exceptions; reduce non-exception `<li>` vertical padding; method description clamp 3 -> 2.
- `src/lib/pillar-summary-prompt.ts`: `WORD_LIMITS.progress/attention/support` -> 25, and update the prompt text to (a) state that non-exception initiatives are rendered as title-only so progress prose is optional, (b) require attentionSummary to name the issue and the next step in one sentence. No new invention rules relaxed.
- `src/lib/pillarSummary.ts`: unchanged.
- Tests: update the word-limit expectation in `src/lib/__tests__/pillarSummary.test.ts` (it asserts `WORD_LIMITS.progress`, so it stays green via the constant — verify), then run vitest and check the dense pillars (Safety Health & Wellness, Our Customers) in the browser.
