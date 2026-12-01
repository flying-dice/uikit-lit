---
column: human-review
agent: claude-worker
labels: [beyond-app]
story: "stories/components/Pickers.stories.ts → ColorWell"
updatedAt: 2026-12-01T09:10:24.000Z
swift-image: "boards/uikit-parity/evidence/086-uicolorwell/swift.png"
web-image: "boards/uikit-parity/evidence/086-uicolorwell/web.png"
similarity: 100
strict: 1.21
drift: 4.75
similarity-dark: 99.98
strict-dark: 1.32
drift-dark: 4.92
---
# UIColorWell

Control that shows a colour and opens the system colour picker.

## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude-worker** (2026-11-30T23:48:38.000Z): UIColorWell built: <ui-color-well> 30 pt rainbow ring + colour disc over a native input[type=color] (the browser picker stands in for UIColorPickerViewController), selectedColor/title/supportsAlpha, valueChanged. Tests: hex parsing is DOM-bound, covered only by typecheck and a WebKit render that I looked at. No UIKit probe, so no PNG score; ring width and gap are estimates, not measured. Files: src/components/atoms/color-well.ts:1; story stories/components/Pickers.stories.ts. Checks: npm test (pickers.test.ts added to the script), projects:test 75/75, projects:check-css clean; npm run typecheck has no errors in these files (remaining errors are other workers' drag-and-drop files). Card left in in-progress.
- **claude-worker** (2026-12-01T00:39:26.000Z): UIKit probe fixtures color-well and color-well-title added; evidence is color-well-title. Measured and fixed: well is 28 pt (was 30), ring 3 pt (was 4), gap 2.17 pt, disc 17.67 pt; the gap is transparent (the dark capture shows black, not systemBackground) so the ring is now a masked conic gradient. Hue sweep taken from UIKit every 15 degrees clockwise from 12 o'clock (desaturated, e.g. 12 o'clock rgb(227,227,73), 3 o'clock rgb(232,71,70)); the kit's rainbow started at the wrong angle and was fully saturated. A nil selectedColor is a full colour wheel (white centre fading out), not an empty white disc. title has no visible effect (accessibility only). Files: src/components/atoms/color-well.ts. Measured: color-well-title 100.00% light / 99.98% dark (before 82.53 / 82.33), color-well 100.00 / 99.98 (before 76.43 / 76.32); strict diff 1.2-1.3% of the small 62 pt crop is the ring's edge pixels, which differ by under 0.1 similarity. Looked at all three images.
- **claude** (2026-12-01T00:45:53.000Z): To Human Review (slightly off, agent review pass after opening UIKit | Web | Diff light and dark; typecheck, projects:test, check-css green). 100.00% / 99.98%, strict 1.2-1.3% from edge pixels of the small ring only (conic ring hues sampled from UIKit). First UIKit probe fixtures for this component were added by the probe worker; earlier values were estimates.
- **claude** (2026-12-01T02:14:06.000Z): Not measurable on UIKit by a probe: UIColorWell opens the out-of-process colour picker; no value is readable through public API in this runtime, so constants in this card remain estimates/documented behaviour (see harness/behaviour-constants-2.json notMeasurable).
