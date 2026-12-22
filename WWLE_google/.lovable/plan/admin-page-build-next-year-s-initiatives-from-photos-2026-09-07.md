# Admin page: build next year's initiatives from photos

A new admin-only page, **Initiative Builder**, where an admin uploads photos of handwritten planning sheets, the AI reads them into structured initiative drafts, the admin reviews and corrects anything the AI was unsure about, then publishes the approved drafts as real initiatives.

## Who can reach it

Only admins. It appears in the top menu as "Builder" for admins only, and the page itself redirects non-admins away (same admin check already used for the user-management page). The extraction endpoint and the publish action each re-check admin rights on the server, so the page being hidden is not the only protection.

## The workflow

1. **Upload** — drag, drop, paste or pick one or more images (PNG/JPG/WebP). Thumbnails appear in an upload tray.
2. **Group** — for each batch the admin says how the pages map to initiatives:
   - one image = one initiative,
   - several images = one initiative (a template spread over pages),
   - one image = several initiatives (a whiteboard listing multiple items — AI splits it and the admin can add/remove/merge the resulting drafts).
   Grouping is done by selecting thumbnails and clicking "Extract as one initiative" or "Extract — may contain several".
3. **Extract** — the AI reads the selected images and returns one or more drafts, each with: title, pillar, subgroup, leader, background, goal statement, methods (description / owner / timing / status) and next actions (description / owner / timing / status).
4. **Review** — the drafts list on the left, the source image on the right, zoomable, so the admin can compare text to the handwriting. Every field is editable.
5. **Publish** — publishes the selected drafts as new initiatives in the chosen pillar/subgroup. They then behave exactly like existing initiatives (editable, presentable, exportable).

## Accuracy: nothing publishes on a guess

- The AI is instructed to return, for every field, the text plus a list of any words or numbers it could not read confidently, and to never invent content — illegible stretches come back as an explicit uncertainty rather than a plausible guess.
- Uncertain words render with a yellow highlight in the draft. A counter shows "3 items need your review".
- Clicking a highlighted word scrolls/zooms the source image so the admin can read the original, type the correction, and the highlight clears.
- **Publish is disabled while any highlight is unresolved**, per draft. An admin can also mark a highlight "confirmed as-is" if the AI actually got it right.
- Empty required fields (title, pillar) also block publishing for that draft.

## Metadata the AI proposes

Pillar, subgroup and leader come back as AI suggestions shown in dropdowns (pillar and subgroup constrained to the existing five pillars and their known subgroups; leader a free-text field). They are always visible and editable before publishing. KPI charts are **not** part of this flow — new initiatives are published without KPI images, and the owner adds those in the normal editor afterwards.

## Technical details

- **Route**: `src/routes/_authenticated/admin/initiative-builder.tsx`, admin-gated like `admin/users.tsx`; head() with its own title/description.
- **Storage**: new private bucket `initiative-intake` (RLS: admins only), files at `intake/<userId>/<timestamp>-<n>.<ext>`. Reads through short-lived signed URLs, same pattern as `src/lib/kpiImages.ts`.
- **Extraction endpoint**: `src/routes/api/initiative-intake/extract.ts`, modelled on `src/routes/api/kpi/suggest-title.ts` — bearer-token `getClaims` auth **plus** a `user_roles` admin check, per-user throttle, the same `toStoragePath` SSRF guard (bucket-scoped), 300s signed URLs. Calls the AI Gateway `/v1/chat/completions` with `google/gemini-3.1-pro-preview` (stronger reading of handwriting than flash), one user message carrying the prompt text plus one `image_url` block per grouped page. Gateway status handling matches the existing convention: pass through 429 / 402, generic message otherwise, no auto-retries.
- **Prompt + parsing**: new `src/lib/initiative-intake-prompt.ts` holding the instruction text and a Zod schema for the response — an array of drafts, each field shaped `{ text: string, uncertain: string[] }`. Response parsed defensively (fenced-JSON tolerant, like `parseTitle` today); a malformed response surfaces as an inline error, never a partial draft.
- **Draft state**: client-side only (React state + `sessionStorage` so a reload doesn't lose work). No new table.
- **Publish**: new `src/lib/initiatives/create.functions.ts` — `createInitiativesFromDrafts` server fn with `requireSupabaseAuth`, admin check, input validated by a new `initiativeCreateSchema` in `src/lib/initiatives/schema.ts` (reuses `methodSchema` / `nextActionSchema`), inserts rows with a slug derived from the title (uniquified), `sort_order` appended within the pillar, `kpis: []`, `updated_by` from claims. Invalidates `INITIATIVES_QUERY_KEY`.
- **Components** under `src/components/intake/`: `IntakeUploader.tsx`, `IntakeDraftCard.tsx`, `UncertainText.tsx` (highlight + inline correction), `SourceImagePanel.tsx` (zoom/pan, reusing the existing zoom overlay approach). Tailwind only, named exports, kebab-case files.
- **Tests**: unit tests in `src/lib/__tests__/` for the extraction-response parser (well-formed, fenced, malformed, empty uncertainty lists), the slug uniquifier, and the "ready to publish" predicate.
- **Docs**: note the new page, bucket and endpoint in `README.md`.

## Approval needed before I run it

The bucket creation and the schema/RLS migration are data-changing steps — I will show you the SQL and wait for your go-ahead before applying it.
