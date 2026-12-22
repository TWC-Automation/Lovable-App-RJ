# Keep initiative titles fully visible on tablet and phone

## Problem
The title box (e.g. "Increase WBP Trained Employees") sets its height once, when the page first loads. When the screen is narrower, or the preview switches to tablet/mobile, the title wraps onto a second line but the box keeps its one-line height, so "Employees" is hidden.

## Fix
- The title box re-measures its height whenever its width changes, so wrapped lines always show.
- Apply the same fix to the auto-growing cells in the Methods and Next Actions tables, which have the same issue.

## Technical details
- `src/routes/_authenticated/initiative.$slug.tsx`: in `AutoTextarea` and `WrapCellInput`, add a `ResizeObserver` on the textarea that reruns the height fit (`height = auto` then `scrollHeight`), disconnecting on unmount.
- Verify with Playwright at 390px and 820px on `/initiative/people-wbp-training`: the title's height covers its `scrollHeight`.
