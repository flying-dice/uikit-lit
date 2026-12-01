---
column: done
labels: [controls-text]
kit: "src/components/atoms/stack-view.ts"
targets: "probe: none; states: board, project-editor-new, project-home"
swift-image: "boards/uikit-parity/evidence/060-uistackview/swift.png"
web-image: "boards/uikit-parity/evidence/060-uistackview/web.png"
similarity: 99.99
strict: 0.12
drift: 0.16
similarity-dark: 99.99
strict-dark: 0.11
drift-dark: 0.16
agent-review: pass
story: "stories/components/Content.stories.ts → StackView"
commit: "ba85b81"
updatedAt: 2026-12-01T09:09:27.000Z
---
# UIStackView

UIStackView. `new UIStackView([views])`, `axis`, `spacing`, `alignment` (incl. baselines), `distribution` (fill, fillEqually, fillProportionally, equalSpacing, equalCentering), layout-margins-relative arrangement; hidden subviews drop out; `setCustomSpacing(_:after:)` / `customSpacing(after:)`


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/060-uistackview/swift.png) | ![Web](evidence/060-uistackview/web.png) | ![Diff](evidence/060-uistackview/diff.png) |
| ![UIKit dark](evidence/060-uistackview/swift-dark.png) | ![Web dark](evidence/060-uistackview/web-dark.png) | ![Diff dark](evidence/060-uistackview/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: app state board. Kit class: src/components/atoms/stack-view.ts:33.
- **claude** (2026-11-30T12:30:00.000Z): Moved tight → close: the PNG diff is now the only parity check, and this card's light similarity is 98.97% (Close ≥ 95, Tight ≥ 99).
- **claude** (2026-11-30T21:46:17.000Z): Coordinator review: opened UIKit | Web | Diff sheet (light and dark): stacks, icon, title, subtitle and progress bar line up; diff is glyph fringes plus the app-icon glyph edges; 99.99% / 99.99%, strict 0.12%. Moved to Done under the standing auto-Done rule; approved-by left empty.
- **claude** (2026-11-30T22:08:52.000Z): Worker (uncommitted; no change in stack-view.ts). Evidence: project-home header card, WebKit, light 99.99% / dark 99.99%, strict 0.12% / 0.11%. Images: icon, title, subtitle and progress bar stacks coincide. Story: Content.stories.ts StackView.
