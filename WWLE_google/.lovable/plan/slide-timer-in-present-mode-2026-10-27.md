# Slide timer in Present mode

## What you get
On the Site Admin page, the Presentation settings card gets two new controls:
- **Show slide timer** (on/off switch). Off by default.
- **Timer style** (shown only when the switch is on): **Timer** (numbers like 1:42) or **Light** (a colored circle only, no numbers, like a stop light).

In Present mode, when it's on, the timer or light shows in the bottom-right corner of each slide:
- 0:00–1:59: green
- 2:00–2:59: orange
- 3:00 and up: red

Each slide keeps its own time. Leave a slide and come back, and it picks up where it stopped. Time only counts while the slide is on screen. Reloading the page resets all timers. The timer never shows in the PDF export.

The setting is shared by everyone and stays as set until an admin changes it, the same as the Pillar Scorecard switch.

## Technical details
- Migration: add `slide_timer_enabled boolean NOT NULL DEFAULT false` and `slide_timer_style text NOT NULL DEFAULT 'timer' CHECK (slide_timer_style IN ('timer','light'))` to `app_state`. The existing admin-only update policy covers both. Then regenerate the types.
- `src/lib/appState.ts`: add the fields to `AppState` and fetch them, plus `setSlideTimerSettings`.
- New pure helper `src/lib/slide-timer.ts`: `timerColor(seconds)` returns green/orange/red, plus `formatElapsed(seconds)`.
- New `SlideTimer` component (bottom-right overlay inside the present stage, using semantic status color tokens). Time per slide is kept in a ref map keyed by slide index, and a 1s interval runs only for the visible slide.
- `present.tsx`: render `SlideTimer` when enabled. Export code is unchanged.
- `admin/users.tsx`: add the switch and a two-option toggle to `PresentationSettingsCard`.
- Tests: add `slide-timer.test.ts` asserting color at 0s, 119s green; 120s, 179s orange; 180s red, and the formatting. Run the suite.
