# Keep the crop dialog open until Cancel

## Problem
Clicking anywhere outside the crop box closes the crop dialog and discards the dropped image, so the upload has to start over.

## Change
Make the crop dialog dismissable only by explicit user action:

- Remove the backdrop click-to-close behavior in the crop dialog, so clicking the dimmed area around the box does nothing.
- Closing stays available through the Cancel button and the X button in the dialog header.
- Also ignore the Escape key so an accidental keypress can't drop the image.

## Technical detail
Single file: `src/components/kpi/CropDialog.tsx` — drop the `onClick` handler on the backdrop wrapper that calls `onCancel`, and stop Escape from bubbling to any dismiss handling. No changes to upload, crop rendering, or storage logic.
