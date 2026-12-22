# KPI stylize feedback chat + slide preview refresh

## Part 1 — Feedback chat for the AI-stylized KPI chart

Today the only option after generating a stylized chart is "Regenerate", which starts over from the original upload. This adds a small feedback box so the owner can iteratively refine the AI version with plain instructions like "remove one line" or "make the axis labels bigger".

## Behaviour

- A "Refine with feedback" area appears under the Stylized (AI) card, only once a stylized version exists.
- The user types an instruction and presses Send (or Enter). The AI edits **the current stylized image**, so changes stack across rounds.
- The exchange is shown as a lightweight session-only list (user instruction + a thumbnail of the resulting version). Nothing is stored in the database; it clears when the editor is closed or the page reloads.
- While generating, the box is disabled and the same streaming preview/blur behaviour as today is used.
- The refined result is uploaded and replaces `stylized_url` for that KPI, same as a regenerate. Selection ("In use") stays as it was.
- "Regenerate" stays, and keeps restyling from the original upload for a clean reset.
- Errors (rate limit, credits, upstream failure) surface in the existing error banner; the typed instruction stays in the box so it can be retried.

## Technical notes

- `src/routes/api/kpi/stylize.ts`: accept two optional fields — `feedback` (trimmed, max ~500 chars) and `base` (`"original" | "stylized"`). Same auth, same throttle, same storage-path SSRF guard (the stylized file already lives in the private `kpi-images` bucket, so it signs identically). When `feedback` is present, the prompt becomes: keep the existing chart as-is, apply only the requested change, plus the existing brand-style constraints and the "do not invent data" rule. No new model, no new endpoint.
- `src/components/kpi/KpiImageEditor.tsx`: extract the current `onStylize` into a shared `runStylize({ imagePath, feedback })` used by both regenerate and refine. Add local state for the instruction input and a `Array<{ instruction: string; preview: string }>` session log.
- New `src/components/kpi/StylizeFeedback.tsx` for the input + session history, so the editor file stays manageable.
- `src/lib/streamImage.ts` is unchanged (body is already `unknown`).
- Prompt-construction helper gets a unit test alongside the existing `src/lib/__tests__` files.

## Part 2 — Refresh button on the Slide Preview

A "Refresh preview" button in the header of the Slide Preview card re-renders the slide with everything current, whether or not it has been saved:

- Pulls the latest KPI chart image for the initiative (including a stylized version just generated or refined).
- Picks up in-progress edits from the editor fields that have not been committed to the draft yet, so the preview matches exactly what is on screen.
- Shows a brief spinning state on the icon while it refreshes; no page reload, no save, and no change to save/cancel behaviour.

### Technical notes

- The preview already renders the `draft` object, but the rich-text and timing fields are uncontrolled, so their newest keystrokes may not be in `draft`. Refresh will first flush the live field values into `draft` (reuse the existing field-sync helper used on save), then bump a `previewKey` used to remount the slide.
- KPI image: `useKpiImage` caches per slug/kpi. Add a refresh signal — clear the entry in `src/lib/kpiImageCache.ts` for this initiative and re-run the hook's fetch via the same `previewKey`, so a freshly uploaded/stylized chart appears.
- After a successful stylize/refine the editor will nudge the same signal automatically, so the common case needs no click.
- Read-only (non-editing) mode keeps the button; it just refetches the KPI image.

- Rename the card heading "Leadership Slide Preview" to "Slide Preview" in `src/routes/_authenticated/initiative.$slug.tsx`.
