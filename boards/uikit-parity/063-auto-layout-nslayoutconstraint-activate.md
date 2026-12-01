---
column: done
labels: [controls-text]
kit: "src/foundation/auto-layout.ts"
story: "stories/components/Foundation.stories.ts → AutoLayout"
targets: "probe: none; states: project-editor-new, project-home, backlog-quick-add"
swift-image: "boards/uikit-parity/evidence/063-auto-layout-nslayoutconstraint-activate/swift.png"
web-image: "boards/uikit-parity/evidence/063-auto-layout-nslayoutconstraint-activate/web.png"
similarity: 100
strict: 0.02
drift: 0.04
similarity-dark: 100
strict-dark: 0.02
drift-dark: 0.04
agent-review: pass
commit: "ba85b81"
updatedAt: 2026-12-01T09:09:27.000Z
---
# Auto Layout: NSLayoutConstraint.activate

Auto Layout: NSLayoutConstraint.activate, layout anchors, layoutMarginsGuide / safeAreaLayoutGuide / keyboardLayoutGuide, priorities, hugging / compression, intrinsicContentSize. Cassowary (kiwi.js) per layout host, priorities as exponential strengths; intrinsic sizes measured (or declared); self...


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/063-auto-layout-nslayoutconstraint-activate/swift.png) | ![Web](evidence/063-auto-layout-nslayoutconstraint-activate/web.png) | ![Diff](evidence/063-auto-layout-nslayoutconstraint-activate/diff.png) |
| ![UIKit dark](evidence/063-auto-layout-nslayoutconstraint-activate/swift-dark.png) | ![Web dark](evidence/063-auto-layout-nslayoutconstraint-activate/web-dark.png) | ![Diff dark](evidence/063-auto-layout-nslayoutconstraint-activate/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: app state project-editor-new. Kit class: src/foundation/auto-layout.ts:87.
- **claude** (2026-11-30T12:30:00.000Z): Moved close → built: the PNG diff is now the only parity check, and this card's light similarity is 73.93% (Close ≥ 95, Tight ≥ 99).
- **claude** (2026-11-30T22:40:00.000Z): Re-framed evidence from the phone list-subtitle-lines fixture (WebKit, clipPad 16/0/4/0 pt padded back; auto-layout lays out the cells): light 100.00%, dark 100.00%, strict 0.020% / 0.025%. Old 73.93% was misframed app-state evidence. auto-layout.ts left as the other worker changed it (displayScale, next 1/64 unit up); no change by me. Looked at the diff: only the chevron's anti-aliasing fringe. No story set for this card (no UI to demo beyond list cells); not done. Not committed.
- **claude** (2026-11-30T22:52:02.000Z): Added Storybook story Foundation.stories.ts -> AutoLayout (constraints demo: label pinned to layoutMarginsGuide in a card with heightAnchor >= 88; live example and code), set the card's story field. No kit change; visual score untouched (probe: none).
- **claude** (2026-11-30T22:52:45.000Z): Coordinator review: re-scored and opened the UIKit | Web | Diff sheet (light and dark): diffs are 1 px glyph fringes (004 also stand-in house/folder glyph edges). Moved to Done under the standing auto-Done rule; approved-by left empty.
