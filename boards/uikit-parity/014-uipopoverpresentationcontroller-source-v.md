---
column: done
labels: [containers]
kit: "src/components/templates/presentation-controller.ts"
targets: "probe: action-sheet-popover; states: labels-picker, page-pages-popover"
swift-image: "boards/uikit-parity/evidence/014-uipopoverpresentationcontroller-source-v/swift.png"
web-image: "boards/uikit-parity/evidence/014-uipopoverpresentationcontroller-source-v/web.png"
similarity: 99.97
strict: 0.05
drift: 0.07
similarity-dark: 99.96
strict-dark: 0.07
drift-dark: 0.08
agent-review: pass
story: "stories/components/Presentation.stories.ts → PopoverPresentation"
commit: "ba85b81"
updatedAt: 2026-12-01T09:09:27.000Z
---
# UIPopoverPresentationController (source view / item

UIPopoverPresentationController (source view / item, adaptive sheet in compact). `sourceView` / `sourceItem` / `sourceRect`, `permittedArrowDirections`, sized by the presented controller's `preferredContentSize`; in compact width the popover presents as a sheet configured by `adaptiveSheetPresent...


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/014-uipopoverpresentationcontroller-source-v/swift.png) | ![Web](evidence/014-uipopoverpresentationcontroller-source-v/web.png) | ![Diff](evidence/014-uipopoverpresentationcontroller-source-v/diff.png) |
| ![UIKit dark](evidence/014-uipopoverpresentationcontroller-source-v/swift-dark.png) | ![Web dark](evidence/014-uipopoverpresentationcontroller-source-v/web-dark.png) | ![Diff dark](evidence/014-uipopoverpresentationcontroller-source-v/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: app state labels-picker. Kit class: src/components/templates/presentation-controller.ts:49.
- **claude** (2026-11-30T20:21:27.000Z): Pair re-taken from the pad probe fixture action-sheet-popover. 99.91% light, 99.87% dark; strict diff 0.118% light, 0.165% dark. Opened the images at zoom: remaining diff is text fringes plus a ~1-2 px vertical offset of title/separators (web card 2 px taller/lower) and the web popover has no arrow, which UIKit draws. Both live in src/components/organisms/alert-controller.ts (action-sheet popover metrics) and src/components/organisms/popover.ts (arrow), not in presentation-controller.ts, so not fixed here; dark misses 99.9 by 0.03 pts. Checks: typecheck and projects:check-css pass, projects:test run. Kit unchanged (no regression possible); full-harness compare not run. Main checkout, uncommitted.
- **claude** (2026-11-30T20:39:22.000Z): Coordinator review: fixed in src/components/organisms/alert-controller.ts (pad popover only). (1) Offset: the pad popover's header sat 1 pt low (title +0.5, message +1); padding-top 14.167 and title-message 5.833 inside .popover. (2) Arrow: added a 32 x 12.5 pt 45-degree triangle with rounded tip and shoulders, centred on the source, above or below the group, filled with the group's resting colour (244,245,245 light; 31,32,32 dark, sampled from UIKit). (3) UIKit's halo is much wider than the old drop-shadow (edge 235 over 255, reaching about 125 pt); replaced the filter with a .halo box-shadow (0 0 170px rgba(0,0,0,0.2)) outside the group, so it is not drawn under the translucent material. Result vs the pad probe fixture action-sheet-popover: 99.97% light, 99.96% dark (was 99.91 / 99.87); strict >24 0.051% light, 0.066% dark (was 0.118 / 0.165). Looked at UIKit, Web and Diff at zoom in both appearances: arrow present at the same x and height, title/separators/rows on the same pixels, remaining diff is glyph fringes. Regression table (full compare before/after, mismatch %): pad action-sheet-popover light 0.09 to 0.03, dark 0.13 to 0.03; pad alert-three-actions light 0.06 to 0.01 (other worker's concurrent change); phone alert-two/three-actions, action-sheet unchanged; no alert fixture rose, 017 unaffected. Other fixtures that moved (list-*, 0 to 0.01-0.08) come from another worker's concurrent list edits, not these files. typecheck, projects:test (75 pass), projects:check-css pass. Main checkout, uncommitted.
- **claude** (2026-11-30T20:39:54.000Z): Coordinator review: re-scored; opened UIKit and Web (013 light halo now matches UIKit's; 014 arrow, header offset and shadow match, text within 1 px). Moved to Done under the standing auto-Done rule; approved-by left empty.
