---
column: in-progress
labels: [app-scenes]
updatedAt: 2026-11-30T23:46:41.000Z
story: Components/Scenes and Sharing > Main menu (UIMenuBuilder)
---
# UIMenuBuilder main menu

Deferred by DESIGN.md §0 (CATALOG: §0). Used in: ALL

## Comments

- 2026-11-30T23:46:41.000Z (backlog worker): Built UIMenuSystem/UIMenuBuilder/UICommand in src/foundation/menu-builder.ts: default standard menu tree (UIMenu.Identifier), buildMenu insert/replace/remove, coalesced setNeedsRebuild, validate (disable commands), key equivalents via UIKeyCommand (performKeyEquivalent). Logic twin: UIKit has no iOS menu-bar probe, so no PNG score. Tests: test/scenes.test.ts (4 menu tests). Story: Components/Scenes and Sharing > Main menu. Checks: typecheck pass; scenes tests pass. Files: src/foundation/{menu-builder,user-activity,scene,activity-view-controller}.ts, test/scenes.test.ts, stories/components/Scenes.stories.ts (main checkout, uncommitted).
