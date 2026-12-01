---
column: in-progress
labels: [app-scenes]
updatedAt: 2026-11-30T23:46:41.000Z
story: Components/Scenes and Sharing > Scenes and state restoration (UIWindowScene, NSUserActivity)
---
# Multiple scenes

Deferred by DESIGN.md §0 (CATALOG: §0). Used in: ALL (iPad)

## Comments

- 2026-11-30T23:46:41.000Z (backlog worker): Built UISceneManager/UISceneSession/UIWindowScene/UISceneDelegate in src/foundation/scene.ts: requestSceneSessionActivation, destruction, connect/disconnect, activation hand-over, lifecycle notifications through the existing postSceneLifecycle; host hooks onSceneConnect/onSceneDisconnect map a scene to a <ui-window>. Not done: the simulator does not yet host more than one ui-window (host wiring left to the app). Behaviour only: no PNG score. Tests: test/scenes.test.ts. Story shares the Scenes story. Checks: typecheck pass; scenes tests pass. Files: src/foundation/{menu-builder,user-activity,scene,activity-view-controller}.ts, test/scenes.test.ts, stories/components/Scenes.stories.ts (main checkout, uncommitted).
- **claude** (2026-12-01T02:14:06.000Z): Nothing to measure on UIKit: multiple scenes are lifecycle and routing only (documented API); a single-scene simulator probe has no values to compare. No change.
