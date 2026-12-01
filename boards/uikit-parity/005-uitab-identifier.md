---
column: done
labels: [containers]
kit: "src/components/templates/tab-bar-controller.ts"
targets: "probe: tab-bar; states: projects-list, recent, settings"
swift-image: "boards/uikit-parity/evidence/005-uitab-identifier/swift.png"
web-image: "boards/uikit-parity/evidence/005-uitab-identifier/web.png"
similarity: 99.96
strict: 0.07
drift: 0.26
similarity-dark: 99.95
strict-dark: 0.09
drift-dark: 1.42
agent-review: pass
commit: "ba85b81"
story: "stories/components/Navigation.stories.ts → TabsAndSidebar"
updatedAt: 2026-12-01T09:09:27.000Z
---
# UITab identifier

UITab identifier, title, image, subtitle, badgeValue, preferredPlacement. `new UITab({ title, image, identifier, viewControllerProvider })`, subtitle (shown in sidebar rows), badgeValue, `preferredPlacement` (`.sidebarOnly` leaves the floating bar only, as on iOS 18.2). `UISearchTab(viewControlle...


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/005-uitab-identifier/swift.png) | ![Web](evidence/005-uitab-identifier/web.png) | ![Diff](evidence/005-uitab-identifier/diff.png) |
| ![UIKit dark](evidence/005-uitab-identifier/swift-dark.png) | ![Web dark](evidence/005-uitab-identifier/web-dark.png) | ![Diff dark](evidence/005-uitab-identifier/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: probe fixture tab-bar. Kit class: src/components/templates/tab-bar-controller.ts:61.
- **claude** (2026-11-30T12:30:00.000Z): Moved tight → built: the PNG diff is now the only parity check, and this card's light similarity is 84.07% (Close ≥ 95, Tight ≥ 99).
- **claude** (2026-11-30T21:50:46.000Z): Evidence: pad probe fixture tab-bar, web padded 32 px each side to the UIKit clipPad frame (2128 px wide). 97.83% light, 98.34% dark, strict 2.48%/1.98%. Seen: the kit bar has no material fill (UIKit rgb 248 light / 19 dark over the bar) because ui-tab-bar paints it with backdrop-filter, which WebKit page.screenshot() drops (capture limit); the hairline and labels sit 1 px off (label baseline 84 vs 85, x +1). All in src/components/organisms/tab-bar.ts, outside this worker's file, so not fixed. The UITab API itself is behaviour; story added.
- **claude** (2026-11-30T22:16:34.000Z): Round 2, src/components/organisms/tab-bar.ts: (1) the material is now two layers, blur and a separate tint (246,247,246 at .85 light, 53,53,53 at .342 dark, the toolbar's measured values), so WebKit screenshots paint the fill (the bar was white; UIKit 247,248,247 / 18,19,19). (2) The separator is the pixel row above the fill (UIKit y31 = 178, fill from y32), not the fill's first row; dark separator is white at 15% (38 over black). Result on the pad tab-bar pair (web padded by clipPad): 97.84/98.37 to 99.02/98.97, strict 2.48/1.98 to 1.30/1.35%. Remaining: every item (icons and labels) sits 1 px right of UIKit (x +1 px: house 324 vs 323, Settings 1712 vs 1711) and label text about 1 px higher; the group offset comes from the EST tabBarItemPaddingH 69.5 / min width 215 metrics, which need a probe re-measure, not a nudge. Not at target. Phone tab-bar fixture 0.96/0.62 to 0.19/0.21; pad 2.1/1.6 to 0.90/0.98 (fixture mismatch).
- **claude** (2026-11-30T22:52:00.000Z): Round 3 (uncommitted), src/components/organisms/tab-bar.ts. Re-measured from the pad tab-bar probe dump: UITabBar lays buttons on whole points (frames 73/292/511/734, widths 215/215/219/224 where flex gave 73.33 and 219.25/224.08), label frames are the text width rounded up to 0.5 pt (36/42.5/42.5/50), and the image+label group lands on that grid rounded down (142.75 to 142.5); the label frame sits 0.5 pt lower (minY 18.5). The EST metrics 69.5 / 215 were right; the error was fractional widths. snapPadItems() now snaps widths and offsets after render and on fonts.ready; the DOM frames equal UIKit's exactly. Pad tab-bar pair (web padded by clipPad): 99.02/98.97 to 99.96/99.95, strict 1.30/1.35 to 0.072/0.085%. Diff opened: only the 'h' of Search and 'y' of Library (glyph AA) and the badge ring remain. Fixture mismatch pad tab-bar 2.1/1.6 to 0.03/0.04; phone tab-bar 0.96/0.62 to 0.19/0.21.
- **claude** (2026-11-30T22:52:44.000Z): Coordinator review: re-scored and opened the UIKit | Web | Diff sheet (light and dark): diffs are 1 px glyph fringes (004 also stand-in house/folder glyph edges). Moved to Done under the standing auto-Done rule; approved-by left empty.
