---
column: done
agent-review: pass
labels: [bars-menus]
kit: "src/components/organisms/toolbar.ts"
targets: "probe: toolbar; states: backlog-editing, backlog-selection"
swift-image: "boards/uikit-parity/evidence/026-uitoolbar-navigation-toolbar/swift.png"
web-image: "boards/uikit-parity/evidence/026-uitoolbar-navigation-toolbar/web.png"
story: "stories/components/Toolbars.stories.ts → Toolbar"
similarity: 99.92
strict: 0.21
drift: 0.27
similarity-dark: 99.92
strict-dark: 0.21
drift-dark: 0.28
commit: "ba85b81"
updatedAt: 2026-12-01T09:09:27.000Z
---
# UIToolbar (navigation toolbar)

UIToolbar (navigation toolbar). Present with UIKit semantics.


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/026-uitoolbar-navigation-toolbar/swift.png) | ![Web](evidence/026-uitoolbar-navigation-toolbar/web.png) | ![Diff](evidence/026-uitoolbar-navigation-toolbar/diff.png) |
| ![UIKit dark](evidence/026-uitoolbar-navigation-toolbar/swift-dark.png) | ![Web dark](evidence/026-uitoolbar-navigation-toolbar/web-dark.png) | ![Diff dark](evidence/026-uitoolbar-navigation-toolbar/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: probe fixture toolbar. Kit class: src/components/organisms/toolbar.ts:13.
- **claude** (2026-11-30T12:30:00.000Z): Moved tight → built: the PNG diff is now the only parity check, and this card's light similarity is 89.13% (Close ≥ 95, Tight ≥ 99).
- **claude** (2026-11-30T15:00:00.000Z): Reframed and fixed; light 99.92%, dark 99.92% (was 89.13% light). Evidence: the old UIKit crop kept the fixture's 16 pt margin, so it was 1302x228 against the web's 1206x228 and scored mostly as a size mismatch. The pair is now the phone fixture over the pad fixture, each UIKit snapshot cropped to the bar's width (probe-out/{phone,pad}/snapshots/toolbar-{light,dark}.png), same size on both sides. Fixes in src/components/organisms/toolbar.ts only: (1) the bar had no fill in WebKit's screenshot (backdrop-filter drops the element's background): split into a blur/saturate layer and a tint layer, tint measured over white and black (UIKit 246,248,246 light, 18,18,18 dark; dark alpha 0.342 from the recipe fit a=0.658, light has no usable fit because it is negative); (2) the hairline was drawn inside the bar at its top and is UIKit's one device pixel above the bar (y 47 vs 48), moved outside; (3) the dark hairline is white at 0.15 (UIKit 38,38,38 over black), black at 0.3 was invisible; (4) glyphs sat about 1.5 pt low in both phone and pad (blue-pixel bounding boxes, +3 to +5 px at 3x, +2 to +4 px at 2x): 3 px bottom padding on .items; (5) the centred action item was 1 pt right of UIKit (x 578 vs 575 at 3x, 1015 vs 1013 at 2x), trailing item padding-start 5 to 7 px. Magic numbers 246/18/0.15/1.5 pt/7 px are measured UIKit values. Before/after pixel mismatch (WebKit, cropped as above), the only fixture rendering ui-toolbar: phone light 1.969 -> 0.128, dark 1.532 -> 0.120; pad light 1.605 -> 0.083, dark 0.999 -> 0.083. Looked at UIKit, Web, Diff light and dark (1x and 6x on the share glyph): left is a 1 px vertical residual on the trash (-1) and compose (+1) glyphs, which is symbol placement in bar-button-item.ts, not touched. Added stories/components/Toolbars.stories.ts (live example plus usage code). Ran: typecheck, projects:test (75 pass), projects:check-css pass. Did NOT run: Projects app parity states (toolbar padding change affects Backlog edit toolbar, trailing padding 5 to 7 only matters next to a centred item), dark/WebKit storybook visual check.
- **claude** (2026-11-30T18:43:24.000Z): Moved to Done under Jonathan's standing instruction to move basically-perfect cards along (board score >= 99.9 light and dark, strict diff under 0.25% of pixels differing by more than 24 levels, images looked at, no unresolved visible defect, regression table clean).
