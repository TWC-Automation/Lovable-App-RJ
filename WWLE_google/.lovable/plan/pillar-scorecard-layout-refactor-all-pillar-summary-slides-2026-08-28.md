# Pillar Scorecard Layout Refactor (all pillar summary slides)

Restyle the shared pillar summary slide so every pillar scorecard — Safety, Health & Wellness; Our People; Our Customers; Continuous Improvement; Philanthropy — matches the attached mockup: a clean left portfolio with code badges, and self-contained tinted attention cards on the right. The mockup is one example of the treatment; nothing is hardcoded per pillar. Header bar, CONFIDENTIAL label, page title, category pill, quarter, status totals, section headers, footer, fonts, tokens and status icons stay exactly as they are.


## 1. What changes

- `src/components/slide/SectionSummarySlide.tsx` — the only file with layout changes. It is the single component behind every pillar's summary slide in Presenter, Export and the slide preview, so all pillars and all three surfaces pick the new look up at once. Pillars without subgroups (Our People, Philanthropy) render one flat portfolio list, and pillars with no flagged methods show the existing empty-state line in the attention column.
- `src/lib/pillarSummary.ts` — small, additive helper only: a display-code formatter (`SHW-O1` instead of `SHW-O #1`) plus exposing the initiative's own progress/attention text to the attention groups. No status logic, ordering, palette or data shape changes.

No new files, no changes to shared chrome (`SlideChrome`), `StatusIcon`, brand components, or any data/service/API code.

## 2. Grid

```text
px-16 gap-10
grid-template-columns: 46% / 54%  (0.85fr 1fr), items-start
```
Both columns start at the same top edge and remain inside the existing auto-fit body region, so the page still fills to the footer with no scrolling. Under `lg`, the grid collapses to one column and the attention cards stack beneath the portfolio, keeping the same badges, icons and card hierarchy.

## 3. Left column — Initiative Portfolio

Rows stay grouped under the existing Operations / Commercial subgroup headings in stored order; all initiatives render.

Every row: status icon at far left, then a small outlined badge with the code only, then the title. The separate "#n" number text is removed — the badge reads `SHW-O1`, `SHW-C2`, etc.

- On track / complete: white background, thin gray divider, neutral outlined badge, regular title weight, no paragraph text.
- At risk / stopped: full-width pale tint background, narrow dark accent rail on the left edge, badge outlined in the accent color, bold title, and a right-aligned `2 METHODS` / `1 METHOD` count derived from the initiative's flagged method count. Equal padding on all exception rows.

Progress paragraphs, attention text and "Ask:" lines are removed from this column entirely.

## 4. Right column — Areas Requiring Attention

The existing selection logic is unchanged: any initiative that has one or more Methods rows stored At Risk (triangle) or Stopped gets a card here, in stored initiative order — regardless of the initiative's own overall status. One card per such initiative, vertically stacked, each with a near-white tinted background, thin border, dark left accent rail, consistent radius and padding, using the initiative's existing status-derived pair color.

Card header: solid blue badge with white text (`SHW-O1`) followed by the bold initiative title. No triangle, no numeric badge.

Card body, in order, each label in the accent color and bold, body copy in black/dark gray:

- **Current status:** the initiative's existing progress summary (the text currently shown in the left blue panels). Falls back to stored Current Results / Goal text when no summary is available.
- **Why attention is required:** rendered only when the existing attention text exists for that initiative. If it is empty, the subsection is omitted — nothing is generated for it.
- **METHODS:** one row per flagged method: small solid-blue numbered circle (1, 2, …), the stored description, and the stored due date right-aligned in its own column (red when the row is flagged delayed, as today). Numbered circles replace the per-method status triangles.

The subtitle "Detail behind the flagged rows at left" and the facing chevrons/connector glyphs are removed — the matching code badge is the only cross-column link.

## 5. Data mapping

| Slide element | Source |
| --- | --- |
| Left row identity | `initiative.code` + `codeNumber` → `SHW-O1` |
| Left row status icon | `initiative.overallStatus` |
| Method count | number of at-risk/stopped `initiative.methods` |
| Card badge/title | same initiative code and stored title |
| Current status | existing per-initiative `progressSummary` (stored-text fallback) |
| Why attention is required | existing `attentionSummary`; omitted when empty |
| Method rows | stored `method.description`, `method.timing`, `method.timingAlert` |

No initiative names, statuses, methods, dates or totals are modified, and no new performance claims are introduced.

## 6. Tokens and icons reused

Existing `StatusIcon` triangle/circle/X, existing `AT_RISK_COLORS` / `STOPPED_COLORS` pair ramps for accent rails, badges and tints, existing WPA green heading color, `var(--font-sans)`, and the existing `useFitScale` auto-fit so type stays as large as fits.

## 7. Limitations to flag

- "Why attention is required" has no dedicated stored field. It maps to the existing attention text, which is empty for some initiatives; those cards will show Current status and METHODS only.
- Method counts come from flagged methods, so an at-risk initiative with no flagged method row shows the tinted row without a count and without a right-side card (unchanged from today).

## 8. Verification

Type check, lint, existing `pillarSummary` tests, plus a browser pass on the Safety, Health & Wellness summary slide in Presenter to confirm single-page fit, badge-only identifiers and no leftover left-column paragraphs.
