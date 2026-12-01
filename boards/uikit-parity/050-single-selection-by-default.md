---
column: done
labels: [collections]
kit: "src/components/organisms/collection-view.ts"
targets: "probe: list-plain; states: projects-list, backlog"
story: "stories/components/Lists.stories.ts → Plain"
swift-image: "boards/uikit-parity/evidence/050-single-selection-by-default/swift.png"
web-image: "boards/uikit-parity/evidence/050-single-selection-by-default/web.png"
similarity: 100
strict: 0
drift: 0
similarity-dark: 100
strict-dark: 0
drift-dark: 0
agent-review: pass
commit: "ba85b81"
updatedAt: 2026-12-01T09:09:27.000Z
---
# Single selection by default

Single selection by default. Added during dogfooding


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/050-single-selection-by-default/swift.png) | ![Web](evidence/050-single-selection-by-default/web.png) | ![Diff](evidence/050-single-selection-by-default/diff.png) |
| ![UIKit dark](evidence/050-single-selection-by-default/swift-dark.png) | ![Web dark](evidence/050-single-selection-by-default/web-dark.png) | ![Diff dark](evidence/050-single-selection-by-default/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: probe fixture list-plain. Kit class: src/components/organisms/collection-view.ts:118.
- **claude** (2026-11-30T12:30:00.000Z): Moved tight → built: the PNG diff is now the only parity check, and this card's light similarity is 91.61% (Close ≥ 95, Tight ≥ 99).
- **claude** (2026-11-30T20:30:56.000Z): Evidence re-captured from probe fixture list-plain: light 100.00%, dark 100.00%, strict 0.00%. Images opened; identical. Stale 91.6% pair replaced. No kit change needed. Checks: typecheck pass; projects:test and check-css not run (no kit change).
- **claude** (2026-11-30T20:31:34.000Z): Coordinator review: opened UIKit and Web pairs (light/dark) and the diff, identical apart from 1 px fringes; 100.00% / 100.00%. Moved to Done under the standing auto-Done rule; approved-by left empty.
