---
column: behaviour-review
labels: [app-scenes]
updatedAt: 2026-11-30T23:46:41.000Z
story: "stories/components/Scenes.stories.ts → MainMenu"
behaviour-checks: pass
kit: "src/foundation/menu-builder.ts"
agent-review: pass
kind: behaviour
---
# UIMenuBuilder main menu

Deferred by DESIGN.md §0 (CATALOG: §0). Used in: ALL

## Checklist
- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)
- [x] Provenance: standard menu tree and identifiers follow the documented UIMenu.Identifier API (documented value); UIKit has no iOS menu-bar probe, so no value is measured on UIKit
- [x] Tests: test/scenes.test.ts (buildMenu insert/replace/remove, coalesced rebuild, key equivalents with validate, menuBarMenus lookup)

## Comments

- 2026-11-30T23:46:41.000Z (backlog worker): Built UIMenuSystem/UIMenuBuilder/UICommand in src/foundation/menu-builder.ts: default standard menu tree (UIMenu.Identifier), buildMenu insert/replace/remove, coalesced setNeedsRebuild, validate (disable commands), key equivalents via UIKeyCommand (performKeyEquivalent). Logic twin: UIKit has no iOS menu-bar probe, so no PNG score. Tests: test/scenes.test.ts (4 menu tests). Story: Components/Scenes and Sharing > Main menu. Checks: typecheck pass; scenes tests pass. Files: src/foundation/{menu-builder,user-activity,scene,activity-view-controller}.ts, test/scenes.test.ts, stories/components/Scenes.stories.ts (main checkout, uncommitted).
- **claude** (2026-12-01T09:14:00.000Z): Gate fix and agent review: kit corrected to src/foundation/menu-builder.ts, story to Scenes.stories.ts -> MainMenu (the export that exists; the old field named a Storybook title). Read menu-builder.ts and test/scenes.test.ts: 4 tests cover buildMenu insert/replace/remove, setNeedsRebuild coalescing, key equivalents plus validate, and menu lookup; no numeric thresholds exist. Nothing is measured on UIKit (no iOS menu-bar probe). PASS for what the card claims (a logic twin of UIMenuBuilder; there is no pixel output). npm test, typecheck, projects:test, check-css pass.
- **claude** (2026-12-01T09:15:45.000Z): To Behaviour Review: behaviour-gate.mjs pass, agent review pass, typecheck, npm test, projects:test and check-css green. No UIKit image exists for this card (no visible output, or out of process / not deterministic), so the PNG gate does not apply. The checklist labels every threshold measured on UIKit, documented value or estimate; the human reads those labels and approves or sends it back.
