# Green gradient home header with dark-green heart

## Step 1 — Render first (no site changes)
Produce a mockup picture of the new home header and share it for approval before touching the site.

## Step 2 — Build (only after you approve the render)
- Remove the nut picture from the top-right of the home page.
- Replace the light-green fade (red-boxed area) with the dark green (#046A38) to bright green (#64A70B) gradient from the reference, including its soft light glow.
- Add a large outlined dark-green heart silhouette where the nuts were, partly cropped off the right edge like the reference.
- "TWC WW LE Initiatives Update" turns white; "Q4 2026 — In Progress" and "Click a status to filter" turn a pale green so they stay readable.
- Owner search button and the four status boxes stay white so they pop on the green.
- Dark mode uses the same green header.

## Technical details
- Edit the hero block in the home route; drop the nuts asset import (delete the asset only with your OK).
- Add a `--gradient-hero` token in styles.css; heart as an inline SVG using brand tokens.
