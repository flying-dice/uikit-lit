---
column: done
labels: [bars-menus]
kit: "src/components/templates/navigation-item.ts"
story: "stories/components/Navigation.stories.ts → NavigationItemTitle"
targets: "probe: nav-bar-standard, nav-bar-large, nav-bar-items; states: projects-list, project-home, issue-detail"
swift-image: "boards/uikit-parity/evidence/019-uinavigationitem-title/swift.png"
web-image: "boards/uikit-parity/evidence/019-uinavigationitem-title/web.png"
similarity: 100
strict: 0.04
drift: 0.04
similarity-dark: 100
strict-dark: 0.04
drift-dark: 0.04
agent-review: pass
commit: "ba85b81"
updatedAt: 2026-12-01T09:09:27.000Z
---
# UINavigationItem title

UINavigationItem title, largeTitleDisplayMode, hidesBackButton, prompt, titleView. Present with UIKit semantics.


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/019-uinavigationitem-title/swift.png) | ![Web](evidence/019-uinavigationitem-title/web.png) | ![Diff](evidence/019-uinavigationitem-title/diff.png) |
| ![UIKit dark](evidence/019-uinavigationitem-title/swift-dark.png) | ![Web dark](evidence/019-uinavigationitem-title/web-dark.png) | ![Diff dark](evidence/019-uinavigationitem-title/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: probe fixture nav-bar-standard. Kit class: src/components/templates/navigation-item.ts:19.
- **claude** (2026-11-30T12:30:00.000Z): Moved tight → built: the PNG diff is now the only parity check, and this card's light similarity is 77.75% (Close ≥ 95, Tight ≥ 99).
- **claude** (2026-11-30T21:44:00.000Z): Evidence re-framed to probe nav-bar-standard (also nav-bar-large 100.00, nav-bar-items 100.00 strict 0.16%, nav-bar-back 100.00): UIKit probe snapshot vs WebKit fixture capture padded back by the fixture clipPad. Light 100.00 / dark 100.00 (strict 0.04% both). Old 77.75% was misframed evidence (web crop without clipPad 16,16,16,0 pt). No kit change needed in navigation-item.ts (it only maps onto the view controller). Saw: Edit, Title, + identical; diff empty. Probe large title 0.01% strict. Story added in stories/components/Navigation.stories.ts. Checks: typecheck, projects:test, projects:check-css pass; no kit file changed so no regression. No worktree (edits in main checkout, uncommitted).
- **claude** (2026-11-30T21:44:17.000Z): Coordinator review: opened UIKit | Web | Diff sheet (light and dark, probe nav-bar fixture): identical bar, glyphs and text, diff shows only a faint fringe; 100.00% / 100.00%. Old low scores were misframed evidence (missing fixture clipPad). Moved to Done under the standing auto-Done rule; approved-by left empty.
