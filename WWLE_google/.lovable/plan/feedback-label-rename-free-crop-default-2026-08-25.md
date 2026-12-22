# Feedback label rename + Free crop default

1. Change the heading above the KPI feedback box from "Refine with feedback" to "Refine stylized version with feedback".
2. Make "Free" the default crop shape for KPI chart uploads instead of 16:9 (all shape options stay available).

## Technical detail

- `src/components/kpi/StylizeFeedback.tsx` line 37: update the label text.
- `src/components/kpi/CropDialog.tsx` line 36: initialize `aspectChoice` to `"free"`; tweak the helper copy if it still implies 16:9 default.
