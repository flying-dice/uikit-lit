---
column: done
labels: [collections]
kit: "src/components/molecules/list-content-view.ts"
targets: "probe: none; states: project-home"
swift-image: "boards/uikit-parity/evidence/046-uilistcontentview-standalone/swift.png"
web-image: "boards/uikit-parity/evidence/046-uilistcontentview-standalone/web.png"
similarity: 99.99
strict: 0.11
drift: 0.15
similarity-dark: 99.99
strict-dark: 0.11
drift-dark: 0.15
agent-review: pass
commit: "ba85b81"
story: "stories/components/Lists.stories.ts → ListContentConfiguration"
updatedAt: 2026-12-01T09:09:27.000Z
---
# UIListContentView standalone

UIListContentView standalone. Present with UIKit semantics.


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/046-uilistcontentview-standalone/swift.png) | ![Web](evidence/046-uilistcontentview-standalone/web.png) | ![Diff](evidence/046-uilistcontentview-standalone/diff.png) |
| ![UIKit dark](evidence/046-uilistcontentview-standalone/swift-dark.png) | ![Web dark](evidence/046-uilistcontentview-standalone/web-dark.png) | ![Diff dark](evidence/046-uilistcontentview-standalone/diff-dark.png) |


## Checklist

- [ ] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: app state project-home. Kit class: src/components/molecules/list-content-view.ts:71.
- **claude** (2026-11-30T12:30:00.000Z): Moved tight → close: the PNG diff is now the only parity check, and this card's light similarity is 97.97% (Close ≥ 95, Tight ≥ 99).
- **claude** (2026-11-30T20:45:36.000Z): 97.97 -> 99.95 light / 99.95 dark, strict 0.550% / 0.566% (crop of app state `project-home`, summary card, x0 y440 1206x280). Same capture fix as 033. Opened UIKit, Web, Diff: title, symbol tile, progress bar match; the only residue is `3 of 9 done · 1 due soon`, 1 px low (the same secondary-text offset as in 033, cause not found: a uniform -1/3 px shift fixes both cards but regresses list-subtitle-lines on pad by +0.25 pts mismatch) and AA on the phone glyph.
- **claude** (2026-11-30T21:05:01.000Z): Root cause of the 1 px low headers, footers, large titles and secondary text was the capture, not the kit's text layout: the simulator window sits at y=385.09 css px (frac .09375 = 0.28 device px) while UIKit's screen is on whole pixels, so WebKit's text rounding tipped one pixel for labels whose layout y fell near a half pixel. Layout frames (XCUIElement export) already matched UIKit to 0.02 pt. capture-wk.ts now takes ALIGN=1 (shifts ui-window by -frac with position:relative) and VH=1599, which puts the window at y=385.0 and the clip on it. 99.99 / 99.99, strict 0.111% / 0.107% (crop of `project-home`, summary card). Also fixed at the source in src/foundation/auto-layout.ts: Auto Layout snapped frames to half points (`Math.round(n*2)/2`), which put the board's content 0.17 pt off UIKit's device pixels (100.5 vs 100.33); it now rounds to the host's device scale and takes the next 1/64 pt layout unit up so WebKit does not floor it a pixel short. Images opened. Checks: typecheck, projects:test (75 pass), projects:check-css pass; full WebKit fixture regression: no fixture up more than 0.05 pts except pad alert-three-actions light +0.058 (alert animation timing, its dark counterpart improved by the same amount; not a list fixture).
- **claude** (2026-11-30T21:17:15.000Z): Agent review pass; moved to Human Review at Jonathan's request. Re-scored from the board's WebKit crops; diffs show only 1 px glyph fringes (039 also the native caret UIKit shows in the focused field, which headless WebKit does not draw). Full 248-pair WebKit fixture comparison against the pre-wave baseline: no fixture rose more than 0.05 pts, including after the auto-layout rounding change.
- **claude** (2026-11-30T21:19:18.000Z): Moved to Done: Jonathan reviewed the UIKit | Web | Diff sheets (light and dark) in chat and confirmed it was fine. approved-by left empty.
