---
column: human-review
agent: claude-worker
labels: [beyond-app]
story: "stories/components/Pickers.stories.ts → PickerView"
updatedAt: 2026-12-01T09:10:24.000Z
swift-image: "boards/uikit-parity/evidence/085-uipickerview/swift.png"
web-image: "boards/uikit-parity/evidence/085-uipickerview/web.png"
similarity: 99.73
strict: 0.7
drift: 1.18
similarity-dark: 99.71
strict-dark: 0.7
drift-dark: 1.51
---
# UIPickerView

Spinning-wheel picker with one or more components.

## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude-worker** (2026-11-30T23:48:38.000Z): UIPickerView built: <ui-picker-view> with dataSource/delegate, per-component scroll-snap wheels (32 pt rows, 216 pt, selection band), selectRow/selectedRow/reloadAllComponents/reloadComponent, didSelectRow only on user change. Tests test/pickers.test.ts:1-40 (4 cases). Rendered in WebKit and looked at; no UIKit probe fixture or Swift probe exists, so there is no swift.png and no PNG score (not fabricated). Row font 23 pt and band radius 8 are from memory, not measured. Files: src/components/atoms/picker-view.ts:1, src/foundation/picker-model.ts:1; story stories/components/Pickers.stories.ts. Checks: npm test (pickers.test.ts added to the script), projects:test 75/75, projects:check-css clean; npm run typecheck has no errors in these files (remaining errors are other workers' drag-and-drop files). Card left in in-progress.
- **claude-worker** (2026-12-01T00:39:26.000Z): UIKit probe fixtures picker-view and picker-view-two (phone, iOS 18.2) added (probe/Sources/Probe.swift, harness/fixtures.json, harness/web/render.ts); evidence is picker-view. Replaced the estimates with measurements: the wheel is a cylinder, not a flat list. Rows sit 31.4 / 58.4 / 76 / 88 pt from the band centre at distance 1-4 (flat layout was 32/64/96), glyphs squashed to 0.84/0.66/0.45/0.30 vertically and 0.90/0.89/0.84/0.80 horizontally, converging on the picker's horizontal centre (so in a 2-wheel picker neighbours lean inward); label alpha 0.76 selected, 0.35/0.33/0.19/0.14 away (same in dark). Row font 23.5 pt (was 23: Cherry ink width 67.4 vs 66.2). Selection band is quaternarySystemFill (alpha 0.08 light / 0.18 dark), 34 pt tall, inset 9, radius ~8 (was tertiary fill, 32 tall). Wheels span 7 pt in each side (two 153 pt wheels at 320 pt). Files: src/components/atoms/picker-view.ts, src/foundation/picker-model.ts. Measured: picker-view 99.73% light / 99.71% dark (before 98.28 / 97.57), picker-view-two 99.34 / 99.33 (before 97.12 / 96.41); strict (>24) diff 0.70%; the remainder is glyph fringe, Fig/Grape (distance 3-4) slightly off. Below the 99.9 target, left in in-progress. Looked at UIKit, Web and Diff in both appearances.
- **claude** (2026-12-01T00:45:53.000Z): To Human Review (slightly off, agent review pass after opening UIKit | Web | Diff light and dark; typecheck, projects:test, check-css green). 99.73% / 99.71%, strict 0.70%: rows at distance 3-4 (Fig, Grape) and 1 px glyph fringes differ; sizes, band and cylinder squash are fitted to UIKit. First UIKit probe fixtures for this component were added by the probe worker; earlier values were estimates.
