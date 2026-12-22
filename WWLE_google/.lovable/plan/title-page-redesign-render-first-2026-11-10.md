# Title page redesign (render first)

## Step 1 — Render for approval (no site changes)
Produce a 1920x1080 mockup image of the new title page and show it in chat:
- Background: the same dark green (#046A38) to bright green (#64A70B) fade used on the home page header.
- Heart: the single open-centre Wonderful heart (from the logo), same faintness as the home page, off the right edge and running off the bottom. The scattered hearts are removed.
- Top: white Wonderful Company logo, above the title.
- Title "TWC LE Wonderful Way" in white.
- Sub-title "Q4 2026" in bright green (#64A70B).
- Below the sub-title: the uploaded product line-up photo (POM, FIJI, wines, pistachios, halos, lemons, etc.).
- Footer copyright line in white, slightly faded.

Wait for your "approve" or changes.

## Step 2 — Build (after approval)
- Store the product photo as a site image.
- Update the title page used in Present mode and PDF export to match the approved render.
- Check it in Present mode with a screenshot.

## Technical details
- Edit `src/components/slide/CoverSlide.tsx`: reuse the home header gradient token and heart SVG; `BrandLogo variant="stacked-reverse"` (or horizontal-reverse) at top; image via lovable-assets pointer.
- Quarter text stays dynamic.
