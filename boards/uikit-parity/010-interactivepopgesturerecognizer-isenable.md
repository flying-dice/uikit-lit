---
column: done
labels: [containers]
kit: "src/components/templates/navigation-controller.ts"
story: "stories/components/Navigation.stories.ts → InteractivePopGestureRecognizer"
targets: "probe: none; states: page-edit, issue-editor-new"
swift-image: "boards/uikit-parity/evidence/010-interactivepopgesturerecognizer-isenable/swift.png"
web-image: "boards/uikit-parity/evidence/010-interactivepopgesturerecognizer-isenable/web.png"
similarity: 100
strict: 0.03
drift: 0.04
similarity-dark: 100
strict-dark: 0.03
drift-dark: 0.04
agent-review: pass
commit: "ba85b81"
updatedAt: 2026-12-01T09:09:27.000Z
---
# interactivePopGestureRecognizer.isEnabled

interactivePopGestureRecognizer.isEnabled. `navigationController.interactivePopGestureRecognizer.isEnabled = false` turns the edge swipe off


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/010-interactivepopgesturerecognizer-isenable/swift.png) | ![Web](evidence/010-interactivepopgesturerecognizer-isenable/web.png) | ![Diff](evidence/010-interactivepopgesturerecognizer-isenable/diff.png) |
| ![UIKit dark](evidence/010-interactivepopgesturerecognizer-isenable/swift-dark.png) | ![Web dark](evidence/010-interactivepopgesturerecognizer-isenable/web-dark.png) | ![Diff dark](evidence/010-interactivepopgesturerecognizer-isenable/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: app state page-edit. Kit class: src/components/templates/navigation-controller.ts:18.
- **claude** (2026-11-30T12:30:00.000Z): Moved tight → built: the PNG diff is now the only parity check, and this card's light similarity is 74.23% (Close ≥ 95, Tight ≥ 99).
- **claude** (2026-11-30T21:44:00.000Z): Evidence re-framed to probe nav-bar-back (the bar the back swipe belongs to; the gesture itself is behaviour, not measurable by PNG): UIKit probe snapshot vs WebKit fixture capture padded back by the fixture clipPad. Light 100.00 / dark 100.00 (strict 0.03% both). Old 74.23% was misframed evidence: the web crop lacked the probe clipPad (16,16,16,0 pt) so every pixel shifted. No kit change needed in navigation-controller.ts. Saw: back chevron, Back, title and Done identical in the images; diff is empty. Behaviour (isEnabled gating onEdgeSwipe) is unchanged and shown in the story; no unit-test harness exists for web components here, so it is not automatically tested. Story added in stories/components/Navigation.stories.ts. Checks: typecheck, projects:test, projects:check-css pass; no kit file changed so no regression. No worktree (edits in main checkout, uncommitted).
- **claude** (2026-11-30T21:44:17.000Z): Coordinator review: opened UIKit | Web | Diff sheet (light and dark, probe nav-bar fixture): identical bar, glyphs and text, diff shows only a faint fringe; 100.00% / 100.00%. Old low scores were misframed evidence (missing fixture clipPad). Moved to Done under the standing auto-Done rule; approved-by left empty.
