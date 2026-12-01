---
column: human-review
agent: claude-worker
labels: [beyond-app]
story: "stories/components/Pickers.stories.ts → CalendarView"
updatedAt: 2026-12-01T09:10:24.000Z
swift-image: "boards/uikit-parity/evidence/093-uicalendarview/swift.png"
web-image: "boards/uikit-parity/evidence/093-uicalendarview/web.png"
similarity: 99.85
strict: 1.16
drift: 1.51
similarity-dark: 99.84
strict-dark: 1.19
drift-dark: 1.53
---
# UICalendarView

Standalone month calendar view with selection and decorations.

## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude-worker** (2026-11-30T23:48:38.000Z): UICalendarView built as a subclass of UIDatePicker's inline calendar (src/components/atoms/date-picker.ts, card 056 geometry reused, file not edited): selectionBehavior single/multi with delegates, availableDateRange, visibleDateComponents, decorationFor (default dot, image, custom view) and reloadDecorations. Selection logic tested in test/pickers.test.ts:80-100; rendered multi-select with a decoration in WebKit and looked at (selected circles and red dot correct). Parity with UIKit inherits the date picker's 99.2% inline measurement; no separate UICalendarView probe, so no PNG score here. Files: src/components/atoms/calendar-view.ts:1, src/foundation/calendar-selection.ts:1; story stories/components/Pickers.stories.ts. Checks: npm test (pickers.test.ts added to the script), projects:test 75/75, projects:check-css clean; npm run typecheck has no errors in these files (remaining errors are other workers' drag-and-drop files). Card left in in-progress.
- **claude-worker** (2026-12-01T00:39:26.000Z): UIKit probe fixtures calendar-view-single and calendar-view-multi (March 2024, en_US, UTC; multi selects 5/12/20 and decorates 12 and 27 with .default(size: .large)) added at 320 x 448.68 pt (UICalendarView.sizeThatFits at 320 pt; its intrinsic size is 391 x 499). Evidence is calendar-view-multi. Fixed: visibleDateComponents set before first render was overridden by the date picker following today (showed the current month); week rows are 57.5 pt at this width (kit 43.67); weekday row 7.9 pt lower and first week 9.1 pt higher than the date picker's inline calendar; columns 45.4 pt wide from 1 pt in; default decoration is a systemFill dot (alpha 0.2 of 120,120,128: rgb 228,228,230 light, 43,43,46 dark), 10 pt for .large, centred on the cell's bottom edge (kit: secondaryLabel dot overlapping the digit). Harness: fixture sets firstWeekday 1 (en_US) since the browser locale is not the simulator's. Files: src/components/atoms/calendar-view.ts. Measured: multi 99.85% light / 99.84% dark (before 71.31 / 69.21), single 99.87 / 99.86 (before 71.34 / 70.67); strict 1.2%, text glyph fringe (sub-pixel column offsets). Below the 99.9 target. Looked at images in both appearances.
- **claude** (2026-12-01T00:45:53.000Z): To Human Review (slightly off, agent review pass after opening UIKit | Web | Diff light and dark; typecheck, projects:test, check-css green). 99.85% / 99.84%, strict ~1.2%: weekday and day numerals have 1 px fringes and the month chevron is a few px off; the 5 / 12 / 20 selection discs and decoration dots match. Reuses card 056's inline calendar geometry. First UIKit probe fixtures for this component were added by the probe worker; earlier values were estimates.
