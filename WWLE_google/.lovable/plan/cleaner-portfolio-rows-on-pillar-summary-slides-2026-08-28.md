# Cleaner portfolio rows on pillar summary slides

Simplify each Initiative Portfolio row: drop owner names and status words, and lift the initiative identifier onto its own line above the title.

## Changes

- Identifier on a line above the title, formatted like the label in the Areas Requiring Attention column: small, bold, uppercase, letter-spaced grey text (e.g. `OC-GB #2`), with the same leading chevron marker in the row's link color when the row is linked.
- Title on the line below, keeping its current weight and size.
- Remove the trailing metadata that currently prints `CODE #N · STATUS · OWNER` — status stays conveyed by the status icon and the color rail.
- Keep the `N methods ›` linkage chip, the exception detail paragraphs, and the right-hand attention column unchanged.

## Technical

Single file: `src/components/slide/SectionSummarySlide.tsx`, portfolio row rendering (~lines 199-223). Replace the single flex-baseline row with a stacked label line + title line, reusing the `text-[0.72em] font-bold uppercase tracking-wider text-neutral-500` label class and the chevron span pattern already used in the attention column. No data, prompt, or logic changes.
