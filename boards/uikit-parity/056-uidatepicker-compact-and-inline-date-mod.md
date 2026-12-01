---
column: human-review
labels: [controls-text]
kit: "src/components/atoms/date-picker.ts"
targets: "probe: none; states: issue-detail-date-picker, issue-editor-due-date"
swift-image: "boards/uikit-parity/evidence/056-uidatepicker-compact-and-inline-date-mod/swift.png"
web-image: "boards/uikit-parity/evidence/056-uidatepicker-compact-and-inline-date-mod/web.png"
similarity: 99.56
strict: 1.51
drift: 2.7
similarity-dark: 99.52
strict-dark: 1.38
drift-dark: 3.64
agent-review: pass
story: "stories/components/Content.stories.ts → DatePicker"
commit: "ba85b81"
updatedAt: 2026-12-01T09:09:27.000Z
---
# UIDatePicker .compact and .inline, .date mode

UIDatePicker .compact and .inline, .date mode. `<ui-date-picker>` date mode: `.compact` (capsule → popover calendar) and `.inline` (month calendar), `minimumDate` / `maximumDate`, `valueChanged`


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/056-uidatepicker-compact-and-inline-date-mod/swift.png) | ![Web](evidence/056-uidatepicker-compact-and-inline-date-mod/web.png) | ![Diff](evidence/056-uidatepicker-compact-and-inline-date-mod/diff.png) |
| ![UIKit dark](evidence/056-uidatepicker-compact-and-inline-date-mod/swift-dark.png) | ![Web dark](evidence/056-uidatepicker-compact-and-inline-date-mod/web-dark.png) | ![Diff dark](evidence/056-uidatepicker-compact-and-inline-date-mod/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: app state issue-detail-date-picker. Kit class: src/components/atoms/date-picker.ts:24.
- **claude** (2026-11-30T11:00:00.000Z): Open gap (from the retired DOGFOODING log): Compact date picker (Issue Detail's Due Date): the web capsule draws the date in the tint colour on a tinted fill; the Swift build shows it in the label colour on a grey fill until it is tapped.
- **claude** (2026-11-30T11:00:00.000Z): Open gap (from the retired DOGFOODING log): Compact date picker's calendar overlay: UIKit shows the calendar in an arrowless, translucent overlay, 319 x 332 pt. iPhone: above the capsule with a 9 pt gap, at x 16-335 when the capsule spans 200-320. iPad: below the capsule, at about x 467-786 when the capsule ends at about 782. The kit uses an arrowed popover centred on the capsule; the two samples do not settle UIKit's horizontal rule. Later calendar fixes (8542458, 9c4d03c, row 258) concern the inline calendar only.
- **claude** (2026-11-30T12:30:00.000Z): Moved tight → close: the PNG diff is now the only parity check, and this card's light similarity is 97.08% (Close ≥ 95, Tight ≥ 99).
- **claude** (2026-11-30T22:08:52.000Z): Worker (uncommitted; date-picker.ts, popover.ts). Causes: (1) capsule colour inverted (UIKit: label colour at rest, tint while open); (2) the month title wrapped; (3) the calendar host carried the HTML popover attribute, whose UA style drew a 3 px black border, a white Canvas background and 7 px of offset: renamed to calendar-popover and the 7 px kept as explicit padding for the geometry measured with it; (4) new arrowless overlay for the compact style on iPhone (popover.ts `overlay`): 319 x 332 pt, 9 pt above the capsule, on the 16 pt margin when it can't centre, material split into a blur layer and a tint layer (rgba 243 245 244 light, 43 dark, 0.94) for WebKit captures. iPad and the arrowed popover are unchanged. Evidence: issue-detail-date-picker overlay crop, light 98.39% / dark 98.43%, strict 3.24% / 2.97% (was 96.26%, 5.30%). iPad issue-detail-date-picker 99.295 -> 99.309, issue-editor-due-date 99.097 -> 99.123 (full screen, before/after). Images: title, weekday row, days, selected day and the frame line up; left over is text fringe, the capsule's edge, and the rows behind the overlay showing through the tint because WebKit's screenshot drops the blur layer (capture limit, not a kit defect). Story: Content.stories.ts DatePicker.
- **claude** (2026-11-30T22:40:38.000Z): Worker 2 (uncommitted; date-picker.ts, popover.ts). Measured against the board's swift.png (WebKit aligned capture, VH=1599 ALIGN=1): (1) UIKit dims the page around the overlay with a wide soft shadow (about 11% black, 45 pt Gaussian reaching 45 pt past the edge; light page 242 -> 221 beside it): added as `.ov-shadow` (box-shadow 0 0 90px 45px rgba(0,0,0,.11)); (2) weekday row was 3 pt too high (glyph extents), title 1 pt too high, day grid 0.33 pt / 0.2 pt: overlay-only offsets in date-picker.ts; (3) capsule was 118 x 32.3 pt, UIKit 120 x 33.67: padding 6.67 x 12; (4) overlay tint alpha 0.94 -> 0.97: with the screenshot dropping the blur layer the rows behind showed as 8-level ghosts; colour unchanged (flat 243 245 244 matches UIKit's 241-243). The ghosts are a capture limit (WebKit page.screenshot drops backdrop-filter), now below the diff threshold. Result: light 99.23% / dark 99.17%, strict 1.95% / 1.81% (was 98.39 / 98.43, 3.24 / 2.97). Left: text fringe on every glyph (UIKit digits render heavier, same extents), the stepper chevrons in the rows beside the overlay, a 1 px line at the overlay's right edge. Full 248-pair compare: no fixture rose from this change (button-filled-image 0 -> 0.11 is a size artefact of another worker's button change: baseline sizeB 402, now 405).
- **claude** (2026-12-01T00:40:57.000Z): Blur-faithful recapture: light 99.23%, dark 99.17 -> 99.19% (strict 2.02% / 1.89%). The popover overlay tint alpha 0.97 (an accommodation for the dropped blur layer) goes back to the measured 0.94: with the blur applied the score is identical (99.23 / 99.19), so the accommodation was unnecessary and is removed in popover.ts. Opened at zoom: the overlay material, shadow and capsule match; what remains is the day-number glyphs sitting about 1.3 px right and 0.5 px up of UIKit's (centroids: 7 at 145.3 vs 143.8, 31 at 528.8 vs 527.4, 15 at 274.6 vs 273.6), the month title 0.8 px right, weekday row exact: grid offsets in src/components/atoms/date-picker.ts, not a file this pass owns. Capture: examples/projects/parity/web/capture-wk.ts with BLUR=1 VH=1599 ALIGN=1 (new mode; blur-shot.ts applies each overlay host's backdrop-filter to the full-resolution software screenshots: Cur = page without the overlay hosts, Sb/Sw = host alone on black/white give premultiplied foreground and remaining backdrop weight T, result = Sb + T x blur(Cur) inside the layer's clip, filters read from the computed style). The screencast frame is only 1 CSS px per pixel and JPEG, so it cannot be scored directly. Worktree: main checkout, uncommitted.
- **claude** (2026-12-01T01:19:50.000Z): Worker (main checkout, uncommitted; date-picker.ts). Blur-faithful capture of issue-detail-date-picker, full 1206x1200 crop: light 99.23 -> 99.56%, dark 99.19 -> 99.52% (strict 2.02 -> 1.51% / 1.89 -> 1.38%). Measured glyph centroids on swift.png: days 1.14 px right and 0.35 px up of UIKit, month title 0.85 px right, weekday row mon -0.3 / sun -1.4 px, disclosure chevron 7 px too far right and 1.7 px low (the 6 pt title gap; UIKit's is 3.4 pt). Overlay-only fixes in date-picker.ts: day grid left -0.49 pt (was -0.2), month button -0.27 pt, weekday row 0.1 pt in and 0.47 pt wider, chevron gap 3.4 pt and margin-top -0.2. Result: days within 0.4 px in x, title 0, chevron 0 / -0.3, weekday -0.4..0.7. The 0.35 px vertical offset of the digits stays: WebKit snaps text to whole device pixels, so any padding change moves them a full pixel to +0.65 (tried 10.33 to 10.7 pt; scores dropped). Opened UIKit/Web/Diff at zoom in both: overlay frame, material, shadow, selected-day disc and capsule match; left are digit AA fringes (UIKit's digits are heavier at the same extents), the stepper chevrons in the rows beside the overlay and a 1 px line at the overlay's right edge. Below 99.9; not at target. Regression and checks as in the 029 entry.
- **claude** (2026-12-01T01:20:41.000Z): To Human Review (slightly off, agent review pass after opening UIKit | Web | Diff light and dark; typecheck, projects:test, check-css green). 99.56% / 99.52%, strict 1.51% / 1.38%. Off: UIKit's digits are heavier at the same extents, the stepper chevrons in the rows beside the overlay, a 1 px line at the overlay's right edge, and a 0.35 px vertical digit offset (WebKit snaps text to whole device pixels).
