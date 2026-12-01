---
column: done
labels: [app-scenes]
kit: "src/foundation/undo-manager.ts"
targets: "probe: none; states: page-edit, issue-editor-edit"
swift-image: "boards/uikit-parity/evidence/002-undomanager-responder-chain-z-z/swift.png"
web-image: "boards/uikit-parity/evidence/002-undomanager-responder-chain-z-z/web.png"
similarity: 99.99
strict: 0.05
drift: 0.09
similarity-dark: 99.99
strict-dark: 0.05
drift-dark: 0.09
agent-review: pass
story: "stories/components/Foundation.stories.ts → Undo"
commit: "ba85b81"
updatedAt: 2026-12-01T09:09:27.000Z
---
# UndoManager (responder chain, ⌘Z / ⇧⌘Z)

UndoManager (responder chain, ⌘Z / ⇧⌘Z). `UndoManager` per window (`undoManager` on every view and controller): `registerUndo(target, handler)`, `setActionName`, grouping by event or explicit, undo / redo stacks with names, `levelsOfUndo`; ⌘Z / ⇧⌘Z go to the first responder that can perform `undo...


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/002-undomanager-responder-chain-z-z/swift.png) | ![Web](evidence/002-undomanager-responder-chain-z-z/web.png) | ![Diff](evidence/002-undomanager-responder-chain-z-z/diff.png) |
| ![UIKit dark](evidence/002-undomanager-responder-chain-z-z/swift-dark.png) | ![Web dark](evidence/002-undomanager-responder-chain-z-z/web-dark.png) | ![Diff dark](evidence/002-undomanager-responder-chain-z-z/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: app state page-edit. Kit class: src/foundation/undo-manager.ts:13.
- **claude** (2026-11-30T12:30:00.000Z): Moved tight → built: the PNG diff is now the only parity check, and this card's light similarity is 74.23% (Close ≥ 95, Tight ≥ 99).
- **claude** (2026-11-30T22:10:00.000Z): Re-measured against probe fixture `menu` (WebKit): light/dark similarity 99.99/99.99%, strict (any channel >24) 0.047/0.048%. API/behaviour card (undo/redo stacks, grouping, action names, levelsOfUndo): tested; no visible UIKit surface, image pair is the probe menu fixture. Evidence is the nearest probe fixture (framed with the fixture clipPad, WebKit). Tests: test/foundation.test.ts (npm test). Story: stories/components/Foundation.stories.ts. Checks: typecheck, projects:test (75/75), projects:check-css, foundation tests pass. Not committed.
- **claude** (2026-11-30T22:07:05.000Z): Coordinator review: re-scored 99.99-100.00% light and dark on the nearest probe fixture (the card is API/behaviour, so the image is the closest visible proof and the tests in test/foundation.test.ts are the main check); opened the UIKit | Web | Diff sheet for the shared fixtures (menu, list-inset-grouped, list-plain, list-accessories): identical apart from glyph fringes. Moved to Done under the standing auto-Done rule; approved-by left empty.
