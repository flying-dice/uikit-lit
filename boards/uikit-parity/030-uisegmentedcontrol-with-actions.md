---
column: done
agent-review: pass
labels: [bars-menus]
story: "stories/components/Controls.stories.ts → SegmentedControl"
kit: "src/components/atoms/segmented-control.ts"
targets: "probe: segmented, segmented-fit; states: issue-editor-new, board"
swift-image: "boards/uikit-parity/evidence/030-uisegmentedcontrol-with-actions/swift.png"
web-image: "boards/uikit-parity/evidence/030-uisegmentedcontrol-with-actions/web.png"
similarity: 99.92
strict: 1.01
drift: 1.3
similarity-dark: 99.92
strict-dark: 0.95
drift-dark: 1.22
commit: "ba85b81"
updatedAt: 2026-12-01T09:09:27.000Z
---
# UISegmentedControl with actions

UISegmentedControl with actions. `UISegmentedControl({ items


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/030-uisegmentedcontrol-with-actions/swift.png) | ![Web](evidence/030-uisegmentedcontrol-with-actions/web.png) | ![Diff](evidence/030-uisegmentedcontrol-with-actions/diff.png) |
| ![UIKit dark](evidence/030-uisegmentedcontrol-with-actions/swift-dark.png) | ![Web dark](evidence/030-uisegmentedcontrol-with-actions/web-dark.png) | ![Diff dark](evidence/030-uisegmentedcontrol-with-actions/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: probe fixture segmented. Kit class: src/components/atoms/segmented-control.ts:24.
- **claude** (2026-11-30T11:00:00.000Z): Closed gap (from the retired DOGFOODING log): Segmented control width in a navigation bar title (the compact board): each segment was 87.5 pt where UIKit's is 89 (269 pt overall against 264.5), so the back button kept 'Back' where UIKit shows only the chevron (68 pt against 44); fixed in 1b8423a (DOGFOODING row 259: the title is its regular labels plus a per-segment padding; iPhone board states 1.27 to 0.34-0.56 pt).
- **claude** (2026-11-30T15:00:00.000Z): Evidence: probe fixture `segmented` (360 pt wide, Day/Week/Month/Year, Week selected), WebKit, both sides cropped to the same 1134 px width (UIKit's canvas was 1176; the control ends at 1127). Fix: the selected label rendered as "We..." (cause: the semibold label sits in an absolutely positioned span inside the regular-weight width ghost `.t`, which had `overflow:hidden; text-overflow:ellipsis`, so the wider semibold text was clipped to the ghost's box); `.t` is now overflow visible and the label span overhangs the ghost by 8 pt a side (ellipsis still applies past that). Measured: similarity 99.26 -> 99.58 -> 99.81 light, 99.50 -> 99.73 dark after the crop and fix. Looked at UIKit, Web, Diff 2x light and dark: remaining differences are 1 px text fringes, the selection pill and a divider about 1 px (3x) right of UIKit's, and a slightly stronger light-mode pill shadow; dark has no visible shadow difference. Not fixed (below a visible threshold, not investigated further). Checked: `npm run typecheck`, `projects:test` (75 pass), `projects:check-css`. Not run: other harness fixtures or app states (board, issue-editor-new) after the CSS change, `segmented-fit` evidence capture, UIKit probe regeneration; the change only touches `.t` overflow in non-apportioned controls.
- **claude** (coordinator, 2026-11-30T17:29:00.000Z): Back to In Progress after I looked at the images: the worker's pass was too generous. Visible defects at 99.8%: selected label "Week" renders clearly bolder in the kit than in UIKit; the pill shadow is stronger; the pill and the divider sit about 1 px (3x) right of UIKit's.
- **claude** (2026-11-30T18:10:00.000Z): Correction after the coordinator's review; the earlier entry's claim that the remaining differences were 'below a visible threshold' was wrong. Fixes, each measured on probe fixture `segmented` (WebKit, same 1134 px crop both sides): (1) Weight: UIKit's ink (sum of pixel darkness per word) was Day 629, Week 1119, Month 1022, Year 641; the kit's regular was 558/910/574 (11% too thin) and semibold Week 1164 (4% too heavy). Label spans now use wght 460 unselected and 560 selected (kit 623, 1121, 1013, 636). Cause is the font rendering, not the named weight; the values are empirical, not UIKit constants. (2) Shadow: UIKit clips the pill's shadow to the control (pixels below the control are untouched white, the kit's leaked 228-ish, and above it 253); the track is now `overflow: clip` with the control's corner radius. Inside the control UIKit reads 215 at the pill's bottom edge, the kit 207; offset 3 to 2 px and opacity 0.12/0.04 to 0.11/0.04 give 212 below and 225 at the side (UIKit 215, 225). In dark UIKit has no shadow (track 28,28,31 beside and below the pill); the shadow is off in dark, which also removed a visible halo and a lighter top band on the pill. The pill's 0.5 pt stroke is removed (UIKit's edge is hard, the kit's drew a 245/250 fringe). (3) Offset: UIKit lays segments on whole points, floor((W - dividers) / n) for all but the last (360 pt: 89, 89, 89, 90), so pill left was 324 px against the kit's 324.75 and the divider 855 against 857.7; `layoutSegments()` now sets explicit columns and the pill from the floored width (the last column keeps minmax(its share, 1fr) so a content-sized control keeps its width). After: pill edges and divider land on UIKit's pixels. Text centroids differ from UIKit by 0.4 to 1.0 px (3x), Month the most (1.0 px). Track colour differs by 1 level in blue and was withdrawn as a defect. Score: similarity 99.92 light and 99.92 dark. Regression, every fixture using ui-segmented-control (only `segmented` and `segmented-fit`; no other harness fixture does), mismatch against probe-out, before (HEAD) / after: segmented light 0.419 / 0.074, dark 0.496 / 0.075; segmented-fit light 3.110 / 2.525, dark 4.116 / 3.659 (the fit fixture's remainder is the UIKit canvas 801x189 against 192 and a separator line, present before; none rose). Looked at UIKit, Web, Diff at 4x, light and dark. Checked: typecheck, projects:test (75 pass), projects:check-css. Not run: app states (board, issue-editor-new nav-bar title view) after the change; the in-bar title-view width rule was left as is.
- **claude** (2026-11-30T17:41:59.000Z): Moved to Done at Jonathan's instruction ("everything in HR looks good to me").
