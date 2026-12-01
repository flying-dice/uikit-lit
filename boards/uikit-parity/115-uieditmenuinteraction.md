---
column: human-review
labels: [beyond-app]
updatedAt: 2026-12-01T09:09:27.000Z
kit: "src/components/organisms/edit-menu-bar.ts"
story: "stories/components/Effects.stories.ts → EditMenuInteraction"
swift-image: "boards/uikit-parity/evidence/115-uieditmenuinteraction/swift.png"
web-image: "boards/uikit-parity/evidence/115-uieditmenuinteraction/web.png"
similarity: 99.79
strict: 0.79
drift: 1.07
similarity-dark: 99.75
strict-dark: 0.79
drift-dark: 1.12
agent-review: pass
---
# UIEditMenuInteraction

UIEditMenuInteraction: UIKit shows the edit menu as a horizontal bar above the selection for touch (the editors' Insert Issue Link on iPhone after a long press); the kit's `UIEditMenuInteraction` shows the vertical menu at the pointer for both pointer and touch (the iPadOS / Mac secondary-click style).


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/115-uieditmenuinteraction/swift.png) | ![Web](evidence/115-uieditmenuinteraction/web.png) | ![Diff](evidence/115-uieditmenuinteraction/diff.png) |
| ![UIKit dark](evidence/115-uieditmenuinteraction/swift-dark.png) | ![Web dark](evidence/115-uieditmenuinteraction/web-dark.png) | ![Diff dark](evidence/115-uieditmenuinteraction/diff-dark.png) |

## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T11:00:00.000Z): Open gap (from the retired DOGFOODING log): UIEditMenuInteraction: UIKit shows the edit menu as a horizontal bar above the selection for touch (the editors' Insert Issue Link on iPhone after a long press); the kit's `UIEditMenuInteraction` shows the vertical menu at the pointer for both pointer and touch (the iPadOS / Mac secondary-click style).

- **claude** (2026-11-30T23:55:32.000Z): Added the horizontal edit menu bar UIKit shows above the point for touch/pen (rounded bar of actions, separators, chevron paging when too wide, flips below when no room); configuration.preferredPresentation automatic|bar|menu (automatic = bar after a touch/pen pointerdown, vertical menu for the mouse). Small edit to src/foundation/edit-menu-interaction.ts (presenter registry, no import cycle). Checked in WebKit. GAP: no UIKit shot of the bar exists on the board, so its size, font and colours are estimates and it has no PNG score. Story: EditMenuInteraction in stories/components/Effects.stories.ts. Checks: npm run typecheck, npm test (new test/effects.test.ts). Worktree: main checkout, uncommitted.

- **claude** (2026-12-01T00:31:32.000Z): Added UIKit probe fixtures edit-menu-bar and edit-menu-bar-paged (UIEditMenuInteraction on a view, presentEditMenu at a fixed point, full-screen snapshot; web twin `editMenu` in harness/web/render.ts). UIKit's bar measured at 3x: 40 pt high (kit had 44), 16 pt item padding (14), items 56.3 / 68 / 70.3 / 96.3 pt for Cut / Copy / Paste / Select All, chevron item 32.7 pt with a bold chevron symbol (kit used a text glyph), 0.5 pt dividers (about 214 light / 64 dark), regular-weight 15 pt label (kit had weight 500), bar fill 245/246 light and 31 dark over the page, arrow 7.7 pt tall with the tip 6.7 pt above the source point (the kit drew none), corner radius about 11 pt. edit-menu-bar.ts now draws all of that, reads dark from the window's traitCollection (it used a media query, so a dark window got the light bar) and flips the arrow below the bar when there is no room. Result on the bar crop (1086x340): light 99.66 / dark 99.28 (first measure after the geometry fix 99.55 / 70.47, the dark number being the media-query bug); strict 0.91% / 1.47%. Looked at UIKit, Web and Diff: geometry, dividers, arrow and chevron agree; what is left is glyph anti-aliasing of the labels (1 px fringes) and a slightly different arrow curve. Not 99.9: text rasterisation differs between WebKit and UIKit. The bar's material is a tint over backdrop-filter, which page.screenshot() drops, so the web pair shows the tint only. Story note updated (no longer 'estimates'). Worktree: main checkout, uncommitted.
- **claude** (2026-12-01T02:45:30.000Z): Worker (main checkout, uncommitted). Re-diffed edit-menu-bar-paged, crop 60,560 1086x340 from probe-out. Largest red regions were geometry, not glyphs: (1) UIKit's dividers are 2 device pixels (0.667 pt, 214 light / 64 dark) starting at the item boundary, the kit drew 1 px one pixel late and the item widths drifted 1 px per item; label frames are the font advance minus a hair (probe 24 / 35.33 / 37.67 / 63.67 pt against the font's 24.25 / 35.67 / 38.03 / 64.06) so widths are floored to the pixel grid, the bar is placed on whole pixels and the chevron item is 33.3 pt (100 px), not 32.7; dividers now land on the same pixel as UIKit's (252/456/667/956). (2) The bar was 1 px high and its labels followed: TIP_GAP 6.7 to 6.37 and labels top -0.33 px; shadow 0 2.5px 24px .25 matches UIKit's ramp above and below to 1-2 levels. (3) The arrow: UIKit's is 18 pt wide at the base, flaring into straight 45 degree sides with a rounded tip 7.2 pt deep; the kit drew concave curves. Fitted the path from per-row widths. (4) The chevron is 6.3 x 10.7 pt; fitted and placed. Result: light 99.66/dark 99.28 to 99.79/99.75, strict 0.91/1.47% to 0.79/0.79%. Opened UIKit/Web/Diff: only label text anti-aliasing is left (WebKit places the HTML text on whole pixels, UIKit half a pixel right); 99.9 not reachable from the kit. The material is a tint over backdrop-filter, which the screenshot drops (capture limit, unchanged). Regression and checks as card 036 (134 fixtures, none beyond 0.05; typecheck, projects:test, projects:check-css pass).
- **claude** (2026-12-01T02:50:55.000Z): To Human Review (slightly off, agent review pass; typecheck, npm test, projects:test, check-css green; full 268-pair compare on main: no rise over 0.05). 99.79% / 99.75%, strict 0.79%. Off: label anti-aliasing (WebKit places text on whole pixels, UIKit half a pixel right) and the bar material is a tint without blur (capture limit). Fixed: 2 px dividers on UIKit's pixels, item widths floored to the pixel grid, bar and chevron geometry, shadow ramp and arrow.
