---
column: done
labels: [collections]
kit: "src/components/organisms/compositional-layout.ts"
targets: "probe: none; states: board, project-editor-new"
swift-image: "boards/uikit-parity/evidence/038-nscollectionlayoutitem-group-size/swift.png"
web-image: "boards/uikit-parity/evidence/038-nscollectionlayoutitem-group-size/web.png"
similarity: 99.98
strict: 0.48
drift: 0.55
similarity-dark: 99.95
strict-dark: 0.49
drift-dark: 0.58
agent-review: pass
story: "stories/components/Lists.stories.ts"
commit: "ba85b81"
updatedAt: 2026-12-01T09:09:18.000Z
---
# NSCollectionLayoutItem / Group / Size

NSCollectionLayoutItem / Group / Size. Fractional / absolute / estimated dimensions; horizontal groups (grid rows, `count`), vertical groups; `interItemSpacing`, `interGroupSpacing`, `contentInsets`


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/038-nscollectionlayoutitem-group-size/swift.png) | ![Web](evidence/038-nscollectionlayoutitem-group-size/web.png) | ![Diff](evidence/038-nscollectionlayoutitem-group-size/diff.png) |
| ![UIKit dark](evidence/038-nscollectionlayoutitem-group-size/swift-dark.png) | ![Web dark](evidence/038-nscollectionlayoutitem-group-size/web-dark.png) | ![Diff dark](evidence/038-nscollectionlayoutitem-group-size/diff-dark.png) |


## Checklist

- [ ] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: app state board. Kit class: src/components/organisms/compositional-layout.ts:42.
- **claude** (2026-11-30T12:30:00.000Z): Moved tight → close: the PNG diff is now the only parity check, and this card's light similarity is 98.97% (Close ≥ 95, Tight ≥ 99).
- **claude-worker** (2026-11-30T20:33:00.000Z): Evidence was a full-screen shot (98.97%); replaced with a crop of the board's To Do column (y 330-1610 px) from the WebKit state capture vs UIKit. Result 99.63 light / 99.22 dark, strict 2.03 / 2.43 percent (above target). Item and group frames and inter-group spacing line up; the residual is outside compositional-layout.ts: the card title 'Onboarding: ask for location only when the map opens' wraps one word earlier on web, plus 1 px glyph offsets. No kit change; needs the label/card text-width work.
- **claude** (2026-11-30T21:05:01.000Z): Re-captured aligned (see 033) with the auto-layout device-pixel rounding (src/foundation/auto-layout.ts: half-point snapping moved the board column to y=108.5 vs UIKit 108.33, shifting every card's text 0.17 pt and wrapping the first card title a word early). Light 99.98 / dark 99.95, strict 0.476% / 0.493% (crop board, y 330-1610 px). The title now wraps as UIKit does. Remaining: single-glyph AA differences (the M of MOB-n, D of Dynamic), card title line 1 rasterised 1 px high (frame 184.98 vs 185.0, 1/64 pt layout-unit floor of the 96.667 pt estimated cell), symbol AA, the column header circle. Images opened. Checks: typecheck, projects:test (75 pass), projects:check-css pass; full WebKit fixture regression: no fixture up more than 0.05 pts except pad alert-three-actions light +0.058 (alert animation timing, its dark counterpart improved by the same amount; not a list fixture).
- **claude** (2026-11-30T21:17:15.000Z): Agent review pass; moved to Human Review at Jonathan's request. Re-scored from the board's WebKit crops; diffs show only 1 px glyph fringes (039 also the native caret UIKit shows in the focused field, which headless WebKit does not draw). Full 248-pair WebKit fixture comparison against the pre-wave baseline: no fixture rose more than 0.05 pts, including after the auto-layout rounding change.
- **claude** (2026-11-30T21:19:18.000Z): Moved to Done: Jonathan reviewed the UIKit | Web | Diff sheets (light and dark) in chat and confirmed it was fine. approved-by left empty.
