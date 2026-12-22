# Fix: exported file saves as "All Files (*.*)" instead of a PDF

## What is happening

The export itself works — slides render, the PDF is built, the download starts. The problem is how the file is handed to the operating system.

The code calls the PDF library's built-in `save()`, which creates an in-memory blob URL and clicks a hidden link. In the Windows Lovable desktop app the save dialog reads the file type from that URL rather than the filename, and a blob URL carries no extension — so Windows offers only "All Files (*.\*)" and the name can land without a `.pdf` suffix.

The current filename also contains spaces (`WPA WW L1 Update_Q3.pdf`), which some download handlers truncate at the first space.

## The fix

In `src/lib/exportSlidesPdf.ts`, replace the library's `save()` with an explicit download:

1. Get the document as a blob and re-wrap it with an explicit `application/pdf` MIME type.
2. Create an object URL, click a temporary anchor with `download="WPA-WW-L1-Update-Q3-2026.pdf"`, then revoke the URL.
3. Sanitize the filename: no spaces, include the year, always end in `.pdf`.

Result: the OS sees a PDF MIME type and a filename that already ends in `.pdf`, so the save dialog defaults to "PDF Document (*.pdf)".

## Filename change

Before: `WPA WW L1 Update_Q3.pdf`
After: `WPA-WW-L1-Update-Q3-2026.pdf`

Say the word if you'd prefer to keep spaces or the original wording — the only requirement is the `.pdf` ending.

## Scope

- One file touched: `src/lib/exportSlidesPdf.ts`.
- All three export paths (top-menu Export, Lock & Advance, archived-quarter review) use this function, so all are fixed together.
- No change to slide content, layout, rendering speed, database, or permissions.

## Verification

- Export from the top menu in the Windows Lovable app and confirm the save dialog shows a PDF file type and a name ending in `.pdf`.
- Open the saved file to confirm it is a valid PDF with the same slides in the same order.
- Repeat for an archived quarter export.
