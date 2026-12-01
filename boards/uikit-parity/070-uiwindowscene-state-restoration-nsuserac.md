---
column: in-progress
labels: [app-scenes]
updatedAt: 2026-11-30T23:46:41.000Z
story: Components/Scenes and Sharing > Scenes and state restoration (UIWindowScene, NSUserActivity)
---
# UIWindowScene state restoration, NSUserActivity

Deferred by DESIGN.md §0 (CATALOG: §0). Used in: ALL

## Comments

- 2026-11-30T23:46:41.000Z (backlog worker): Built NSUserActivity (encode/decode, userActivityWillSave, current/invalidate, URL ?activity= carry) and UIStateRestorationStore (localStorage) in src/foundation/user-activity.ts; scene sessions persist stateRestorationActivity and restoreSessions() reconnects (scene.ts). Behaviour only: no PNG score. Tests: test/scenes.test.ts. Story: Scenes and state restoration. Checks: typecheck pass; scenes tests pass. Files: src/foundation/{menu-builder,user-activity,scene,activity-view-controller}.ts, test/scenes.test.ts, stories/components/Scenes.stories.ts (main checkout, uncommitted).
- **claude** (2026-12-01T02:14:06.000Z): Nothing to measure on UIKit: state restoration and NSUserActivity have no visual or numeric behaviour a probe can read (the encode/decode and persistence are logic twins of documented API). No change.
