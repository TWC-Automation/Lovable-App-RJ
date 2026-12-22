# Fill the summary lines instead of cutting text early

## Problem

On the pillar scorecard, progress text is trimmed by a fixed word count (20 words for normal rows, 30 for exception rows) before it is rendered. Because the trim happens on words, not on the actual rendered width, most rows stop mid-line and add an ellipsis while a lot of horizontal space is still free — and some rows drop a single word onto a new line with nothing after it.

## Approach

Stop truncating by word count. Give each row the full stored text and let the layout decide how much fits, clamping at a whole number of lines so the ellipsis only ever appears at the true end of the last visible line.

1. Left column progress line
   - Use the full stored `currentResults` / `goal` text (whitespace-normalised, no word budget).
   - Clamp with CSS line clamping: 2 lines for normal rows, 3 lines for exception rows (at risk / stopped), so exceptions keep the extra room they have today.
   - Ellipsis is applied by the browser at the end of the last line, so lines are always filled edge to edge.

2. Right column flagged method descriptions
   - Same change: drop the 22-word trim, render full text, clamp to 3 lines.

3. AI narrative
   - Raise the progress/attention/support word ceiling from 30 to 45 words so the AI text is no longer the limiter when the space allows more. Prompt guidance stays "concise, no invention".

4. Keep the fit behaviour
   - The existing auto-fit sweep still drives font size; line clamping caps each row's height, so the slide stays inside the frame and the sweep can still grow type to fill down to the footer.

## Technical notes

- `src/components/slide/SectionSummarySlide.tsx`: replace `limitWords(...)` fallbacks with full normalised text; add a clamp style (`display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: N; overflow: hidden`) on the progress paragraph and method description spans. Clamp count from `isException`.
- `src/lib/pillarSummary.ts`: `collectFlaggedMethods` stops word-trimming descriptions (keeps `stripRichText` + whitespace normalisation); `fallbackProgress` equivalent no longer applies a word budget. `limitWords` stays exported for other callers and its unit tests.
- `src/lib/pillar-summary-prompt.ts`: bump `WORD_LIMITS` progress/attention/support to 45 and match the prompt text.
- Existing `pillarSummary` tests updated for the untrimmed descriptions; verify the rendered slides in the browser for the dense pillars (Our Customers, Safety, Health & Wellness) to confirm no overflow and no early ellipses.
