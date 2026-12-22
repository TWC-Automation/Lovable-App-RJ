# Rebrand from Wonderful Pistachios & Almonds to The Wonderful Company

## What changes
1. **Top menu (every page)** – the circled logo becomes the color "The Wonderful Company" logo. In dark mode it switches to the white long version.
2. **Slide header bar (regular slides)** – the small white logo top-left becomes the white long "The Wonderful Company" logo.
3. **Divider pages** – the logo under the section name becomes the white "The Wonderful Company" logo (long version; the stacked white version is used wherever a stacked logo appeared).
4. **Present mode top bar** – the small logo next to "Q1 2027 · WW REVIEW" becomes the white long version.
5. **Footer copyright on all slides** (dividers, initiative slides, scorecards, cover, PDF export) – "© 2027 Wonderful Pistachios and Almonds" becomes "© 2027 The Wonderful Company". Year stays automatic.
6. **Sign-in page** – stacked logo becomes the stacked "The Wonderful Company" logo (white version on a green backing, since only a white stacked file was provided).
7. **Other text** – page descriptions, the logo's alt text, and the AI chart-styling instructions say "The Wonderful Company" instead of Wonderful Pistachios.

## Not changed unless you say so
- The green colors, fonts and pistachio/almond photos.

## Technical details
- Upload the 3 SVGs (`Won_company_4c_sm`, `Won_company_Wht_lg`, `Won_company_stacked_Wht_lg`) via lovable-assets into `src/assets/`.
- Point `BrandLogo.tsx` variants (`horizontal`, `horizontal-reverse`, `oneline-reverse`, `stacked`, `stacked-reverse`) at the new pointers; keep variant names so every caller updates automatically.
- `SlideChrome.tsx` copyright string updated; update any test asserting it.
- Update `index.tsx` head descriptions and `kpi-stylize-prompt.ts` wording.
- Old WPA logo pointers left in place (not deleted) so archived previews keep working.

## Title (cover) page
8. Big black title changes from "WPA WONDERFUL WAY" to "TWC LE WONDERFUL WAY".
9. The stacked logo at the bottom becomes the green stacked "The Wonderful Company" logo (the new file you sent). The sign-in page uses this green stacked logo too, instead of white-on-green.
10. Copyright reads "© 2027 The Wonderful Company" (covered by item 5).
11. The pistachio/almond photos are replaced with Wonderful hearts (the heart shape from the logo), placed in the same scattered spots, mixing sizes, sharp and blurred (to mimic depth like the nuts), in the logo's dark green and light green.

Technical: hearts drawn as a reusable heart shape taken from the logo file, colors added as brand tokens (dark/light green from the logo), blur via filter classes; also used in the PDF export since it renders the same slide.

## WPA becomes TWC everywhere
12. Every visible "WPA" changes to "TWC" — e.g. home heading "TWC WW L1 Initiatives Update", browser tab titles, page descriptions, help text, slides and PDF export file names. Initiative text typed by users is not touched.
