# Builder: title-only initiatives, pillar details shown once

## 1. Never fill the Goal statement from pictures
- Change the picture-reading instructions: the full "Major Initiative" text always goes into **Initiative title**, word for word (no shortening, no splitting).
- Remove the goal field from what the AI is asked to return; anything it still returns for goal is thrown away.
- Remove the **Goal statement** box from Builder draft cards. Published initiatives start with an empty goal, which the initiative leader fills in later in the normal editor.

## 2. Show Pillar, Sub-section and Pillar goal statement once per pillar
- In Builder step 2, each picture tab already has a header block with the Pillar KPI picture. Move **Pillar**, **Sub-section** and **Pillar goal statement** into that header block.
- Changing them there updates every draft in that tab at once.
- Remove those three boxes from each initiative card. Cards keep: Title, Leader, Background, Methods, Next Actions.
- In the "All drafts" tab, each card shows a small read-only label (e.g. "Our Customers · Operations") so you still know where it belongs.

## 3. Fix the existing 2027 drafts (needs your OK before I run it)
- For the 5 Continuous Improvement 2 drafts, put the full Major Initiative text (currently in Goal) back into the Title.
- Clear the Goal statement on all 2027 drafts.
- I will show you the exact change and wait for approval before applying.

## Technical details
- `src/lib/initiative-intake-prompt.ts`: drop `goal` from field list/JSON example; title rule = full verbatim Major Initiative text. Keep schema `goal` optional and force empty in `initiativeIntake.ts`.
- `IntakeDraftCard.tsx`: remove goal, pillar, sub-section, pillar goal inputs; add read-only pillar label.
- Step 2 tab header (same place as Pillar KPI panel): new batch-level fields that write `category`, `subgroup`, `pillarGoal` to all drafts in the batch via existing autosave.
- Publish keeps using `pillarGoal` from the first draft with text (unchanged).
- Tests: update `initiativeIntake.test.ts` (goal always empty, title kept verbatim) and add one for batch-level pillar update applying to every draft in the tab.
