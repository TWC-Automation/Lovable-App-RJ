# Downloadable pillar sheet (PDF + Excel) from the Builder

Recreate the attached planning template as a download, in both a landscape PDF and an editable Excel workbook, and capture the extra template columns we don't hold yet.

## What the sheet looks like

One sheet per pillar, matching the attached example:

- Top band: function label (left) and pillar name (right), dark text on green.
- Green block: **Pillar Goal Statement** on the left, **Pillar KPIs** on the right.
- Dark blue header row, then one block per initiative:
  `# | Major Initiative | Major Initiative Leader | Method | Method Control Item | Method Leader | Method Timing | Supporting Team Members | Sign Offs`
- Initiatives numbered 1..n in the app's existing pillar order; the initiative name and leader cells span that initiative's method rows. Each block keeps a trailing blank method row like the template.
- Blank cells stay blank rather than being filled with placeholder text.

## Where you download it

Two places, each offering both **PDF** and **Excel**:

1. **Builder page** — "Download template sheet" for the drafts currently on screen (a draft with no pillar chosen lands in an "Unassigned" sheet). Works before publishing.
2. **Home page / header Export menu** — the full set of live initiatives, one sheet (or PDF page group) per pillar, in the same order as the app.

PDF = one landscape page group per pillar, page-breaking when an initiative doesn't fit. Excel = one worksheet per pillar with merged cells, column widths, frozen header and the green/blue fills, so it can be edited like the original file.

## New data the template needs

Currently missing, so both the AI extraction and the editors gain them:

- Per method row: **Control Item**, **Supporting Team Members**, **Sign Offs** (plus the existing Leader → "Method Leader" and Timing → "Method Timing").
- Per pillar: **Pillar Goal Statement** and **Pillar KPIs**.

Handling:

- The intake prompt is extended to read those method columns, with the same `{text, uncertain[]}` uncertainty flagging and yellow highlights, so nothing publishes on a guess.
- Draft cards get the three extra method columns and, once a pillar is chosen, editable Pillar Goal Statement / Pillar KPIs fields for that pillar.
- The normal initiative editor gains the three method columns too, so existing initiatives can be completed.
- Pillar goal statement and KPIs are shared per pillar and stored in a new small table, editable by admins.

## Technical details

- **Method model**: `MethodRow` gains optional `controlItem`, `supportingMembers`, `signOffs` (all short text); `methodSchema` in `src/lib/initiatives/schema.ts` gains the same optional fields. Methods are stored in the existing `methods` jsonb column, so no migration is needed for them.
- **Migration (needs your approval before it runs)**: new table `public.pillar_info` — `category` (unique, one of the five pillar ids), `goal_statement`, `kpis`, `updated_by`, timestamps + update trigger. GRANTs for `authenticated` and `service_role`; RLS: any signed-in user reads, only admins (`has_role(auth.uid(),'admin')`) insert/update. Read via a `pillarInfo` query in `src/lib/pillar-info/service.ts`; writes via a new `savePillarInfo` server fn with `requireSupabaseAuth` + admin check.
- **Shared sheet model**: `src/lib/template-sheet/build.ts` turns either live initiatives or Builder drafts into a pillar-agnostic structure (`PillarSheet` with header text, goal/KPI text and `SheetInitiative[] → SheetMethodRow[]`), so PDF and Excel render identical content. Unit tests cover row spanning, ordering, the trailing blank row and the unassigned bucket.
- **PDF**: `src/lib/template-sheet/export-pdf.ts` using the already-installed `jspdf` plus `jspdf-autotable` (new dependency) — landscape A3-ish px format, rowSpan for the initiative/leader cells, brand green `#94C83D`-family fill for the goal band and the existing dark blue for the header row. Downloaded through the same explicit `application/pdf` blob helper used by the slide export.
- **Excel**: `src/lib/template-sheet/export-xlsx.ts` using `exceljs` (new dependency, browser build) — merged cells, fills, borders, wrapped text, column widths, freeze panes; downloaded as an `.xlsx` blob.
- **UI**: new `src/components/export/TemplateSheetMenu.tsx` (PDF / Excel dropdown) reused on the Builder page and in the header Export area. Extraction request also moves out of the component into `src/lib/initiative-intake.service.ts` so no React component calls `fetch` directly.
- **Prompt/parse**: `src/lib/initiative-intake-prompt.ts` adds `controlItem`, `supportingMembers`, `signOffs` to the row schema and `pillarGoal` / `pillarKpis` to the draft payload; existing tests extended.
- **Docs**: README gains a short section on the template download and the new pillar-level fields.

## Approval

The `pillar_info` table and its access rules are a database change — I'll show you the SQL and wait for your go-ahead before applying it. No other data is modified.
