# Suggested KPI Title from the uploaded chart

Let the AI read the uploaded chart image and propose a short KPI title, which the editor shows as a suggestion the user can apply, edit, or ignore.

## How it works for the user

1. In the **KPI Chart Image** card, after an image is uploaded (original or stylized), a small line appears under the "KPI title" field: **Suggested KPI Title: "Physical Activity/Min. Per Day"** with **Use this** and **Dismiss** actions.
2. A **Suggest title** button (with a sparkle icon) sits next to the field so the user can request or re-request a suggestion at any time while in Edit mode.
3. The suggestion never overwrites the existing title on its own. Clicking **Use this** puts it into the KPI title field as an unsaved draft edit, so it only persists when the user clicks **Save**.
4. If no image is uploaded yet, the button is hidden — there is nothing to read.
5. Errors (rate limit, credits, unreadable image) show as inline text in the card, same as the stylize flow.

## Suggestion behaviour

- The model reads any handwritten or printed heading/axis labels in the chart and returns a concise title in title case, under ~60 characters, with no "KPI" prefix and no trailing punctuation.
- If the drawing has no legible title, it infers one from the axis labels (e.g. "Physical Activity/Min. Per Day").
- If it cannot read anything useful, it returns nothing and the UI says no title could be read from the image.
- Auto-suggest triggers once per newly uploaded image (so the user "first sees" a suggestion, as requested), then only on explicit button clicks.

## Technical details

- New server route `src/routes/api/kpi/suggest-title.ts`, modelled directly on the existing `src/routes/api/kpi/stylize.ts`: same bearer-token auth via `getClaims`, same per-user throttle, same `toStoragePath` SSRF guard restricting input to paths inside the private `kpi-images` bucket, same 300s signed URL for the upstream call.
- Calls the Lovable AI Gateway `/v1/chat/completions` with `google/gemini-3.7-flash`, one user message containing the instruction text plus an `image_url` block pointing at the signed URL. Returns JSON `{ title: string | null }`; the title is trimmed and length-capped server-side.
- Gateway status handling follows the existing convention in `stylize.ts`: pass through 429 ("rate limited"), 402 ("credits exhausted"), everything else a generic failure message — no automatic retries.
- Prompt text lives in a new `src/lib/kpi-title-prompt.ts` alongside the existing `kpi-stylize-prompt.ts`.
- `src/components/kpi/KpiImageEditor.tsx` gains an optional `onSuggestTitle?: (title: string) => void` callback plus local suggestion state (`suggestion`, `suggesting`, `dismissed`), and calls the new endpoint using the current selected image's storage path.
- `src/routes/_authenticated/initiative.$slug.tsx` passes `updateKpiName` down as that callback, so applying a suggestion flows through the existing draft/save buffer — no new persistence path, no schema change.
- No database or storage changes; no change to the presenter slide rendering.
