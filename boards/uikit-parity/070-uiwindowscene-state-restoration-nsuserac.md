---
column: behaviour-review
labels: [app-scenes]
updatedAt: 2026-11-30T23:46:41.000Z
story: "stories/components/Scenes.stories.ts → SceneRestoration"
behaviour-checks: pass
kit: "src/foundation/user-activity.ts, src/foundation/scene.ts"
agent-review: pass
kind: behaviour
---
# UIWindowScene state restoration, NSUserActivity

Deferred by DESIGN.md §0 (CATALOG: §0). Used in: ALL

## Checklist
- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)
- [x] Provenance: NSUserActivity encode/decode, userActivityWillSave and stateRestorationActivity persistence follow the documented API (documented value); harness/behaviour-constants-2.json notMeasurable: nothing readable on UIKit
- [x] Tests: test/scenes.test.ts (activity round trip, URL carry, store persist/list, restoration reconnects scenes with saved activity)

## Comments

- 2026-11-30T23:46:41.000Z (backlog worker): Built NSUserActivity (encode/decode, userActivityWillSave, current/invalidate, URL ?activity= carry) and UIStateRestorationStore (localStorage) in src/foundation/user-activity.ts; scene sessions persist stateRestorationActivity and restoreSessions() reconnects (scene.ts). Behaviour only: no PNG score. Tests: test/scenes.test.ts. Story: Scenes and state restoration. Checks: typecheck pass; scenes tests pass. Files: src/foundation/{menu-builder,user-activity,scene,activity-view-controller}.ts, test/scenes.test.ts, stories/components/Scenes.stories.ts (main checkout, uncommitted).
- **claude** (2026-12-01T02:14:06.000Z): Nothing to measure on UIKit: state restoration and NSUserActivity have no visual or numeric behaviour a probe can read (the encode/decode and persistence are logic twins of documented API). No change.
- **claude** (2026-12-01T09:14:00.000Z): Gate fix and agent review: kit corrected to src/foundation/user-activity.ts and scene.ts, story to Scenes.stories.ts -> SceneRestoration. Read both files and test/scenes.test.ts: round trip, userActivityWillSave, current activity, URL carry, store persistence and a new manager restoring open scenes are tested. Behaviour is documented API only, no numeric thresholds, nothing measured on UIKit. PASS. npm test, typecheck, projects:test, check-css pass.
- **claude** (2026-12-01T09:15:45.000Z): To Behaviour Review: behaviour-gate.mjs pass, agent review pass, typecheck, npm test, projects:test and check-css green. No UIKit image exists for this card (no visible output, or out of process / not deterministic), so the PNG gate does not apply. The checklist labels every threshold measured on UIKit, documented value or estimate; the human reads those labels and approves or sends it back.
