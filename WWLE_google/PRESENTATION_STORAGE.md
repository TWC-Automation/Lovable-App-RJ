# Saved quarterly presentations

The dashboard, archive review, and quarter-lock PDF exports share the same storage flow.
The first export saves its PDF in the existing Firebase Storage bucket; subsequent exports
with identical inputs download that PDF without rendering slides or calling AI again.

Objects are private and served through the authenticated `/api/presentations` endpoint.
The runtime uses the existing Firebase Admin bucket configuration and credentials.
No new bucket, Firebase rules, public download token, or dependency is required.

## Layout

```text
wwle/presentations/2027/Q2/<sha256-of-inputs>/
  inputs.json
  <generation-uuid>.pdf
```

`inputs.json` records the quarter/year, complete initiative inputs, chart file references
and selection, scorecard setting, template version, generated summaries, selected chart
image bytes, generation time, generating user, and the paired PDF filename.

Content, chart selection/reference, quarter, scorecard setting, or template version changes
create a new version. Existing exports remain intact. Archived exports use the archived
chart rows. Chart bytes in the snapshot remain available after live charts are replaced.

Bump `PRESENTATION_VERSION` in `src/lib/presentation-inputs.ts` whenever slide layout,
branding assets, or summary prompts change. Historical exports are not backfilled;
they are saved when next viewed or exported.

## Consistency and failure behavior

The PDF is uploaded before inputs.json. A create-only Cloud Storage precondition on
inputs.json selects the first complete version when clients export simultaneously.
Losing clients discard their own PDF and download the winning version. Concurrent first
requests can still generate twice; subsequent requests reuse the committed version.

Storage errors are shown as export errors, not silently treated as cache misses.
Requests, including embedded chart inputs, are limited to 30 MiB.
An interrupted upload before inputs.json is committed can leave an unreferenced PDF;
it is never served as a completed export. No automatic retention/deletion policy is added.

AI service failures still use the app's existing deterministic summary fallback.
That rendered result is retained with the PDF; it is not automatically regenerated.
The format remains PDF, not an editable PowerPoint file.

## Validation

Run `npm test`, `npx tsc --noEmit`, and a production build with
`NITRO_PRESET=node-server`. Storage tests use an in-memory bucket double and cover
authorization, input validation, cache hits/misses, version changes, concurrent saves,
partial upload failure, and request size. Export tests verify cache hits skip AI and
rendering and that archived chart inputs are used.

## Archived-quarter viewing

Archived quarters open a PDF viewer, not the interactive slide renderer used by draft previews.
The viewer and its Download PDF link use the same saved file, including the cover slide.
The browser must support inline PDFs; Open PDF and Download PDF remain available as fallbacks.

Each lock has a fixed folder:

```text
wwle/presentations/2027/Q1/archive-<quarter-lock-id>/
  inputs.json
  <generation-uuid>.pdf
```

The first request pins a matching existing export if one exists; otherwise it renders the
locked snapshot once and saves the PDF. Later requests use that fixed archive folder even
when the current template version or live presentation settings change. The server checks
that the archive still exists and the submitted initiative/chart inputs match its snapshot.
No live-quarter data is substituted when an archived snapshot is missing.

New locks record the scorecard setting and return their stored snapshot and archive ID to
the exporter. That exporter saves the PDF in the fixed archive folder immediately. Older
snapshots without a scorecard setting default to including scorecards, matching the original
archive preview. Viewing or downloading an archive never advances or restores a quarter.
