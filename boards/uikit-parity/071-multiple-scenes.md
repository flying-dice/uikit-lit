---
column: behaviour-review
labels: [app-scenes]
updatedAt: 2026-11-30T23:46:41.000Z
story: "stories/components/Scenes.stories.ts → SceneRestoration"
behaviour-checks: pass
kit: "src/foundation/scene.ts"
agent-review: pass
kind: behaviour
---
# Multiple scenes

Deferred by DESIGN.md §0 (CATALOG: §0). Used in: ALL (iPad)

## Checklist
- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)
- [x] Provenance: scene session lifecycle and activation hand-over follow the documented UIScene API (documented value); nothing measured on UIKit (a single-scene probe has no values to compare)
- [x] Tests: test/scenes.test.ts (connect, activation hand-over, foreground existing session, disconnect keeps session, destruction discards it)
- [ ] Gap: the simulator (examples/) does not host more than one ui-window; the kit exposes onSceneConnect/onSceneDisconnect hooks, wiring is left to the app

## Comments

- 2026-11-30T23:46:41.000Z (backlog worker): Built UISceneManager/UISceneSession/UIWindowScene/UISceneDelegate in src/foundation/scene.ts: requestSceneSessionActivation, destruction, connect/disconnect, activation hand-over, lifecycle notifications through the existing postSceneLifecycle; host hooks onSceneConnect/onSceneDisconnect map a scene to a <ui-window>. Not done: the simulator does not yet host more than one ui-window (host wiring left to the app). Behaviour only: no PNG score. Tests: test/scenes.test.ts. Story shares the Scenes story. Checks: typecheck pass; scenes tests pass. Files: src/foundation/{menu-builder,user-activity,scene,activity-view-controller}.ts, test/scenes.test.ts, stories/components/Scenes.stories.ts (main checkout, uncommitted).
- **claude** (2026-12-01T02:14:06.000Z): Nothing to measure on UIKit: multiple scenes are lifecycle and routing only (documented API); a single-scene simulator probe has no values to compare. No change.
- **claude** (2026-12-01T09:14:00.000Z): Gate fix and agent review: kit corrected to src/foundation/scene.ts, story to Scenes.stories.ts -> SceneRestoration (shared story, no separate multi-scene export). Read scene.ts and the two scenes tests: connect, hand-over, disconnect vs destruction are tested. Documented API only, no constants. Gap stated honestly: no multi-window host in the simulator, so the kit API is verified by unit tests only, not end to end. PASS for the kit API the card claims; the host wiring is app-side.
- **claude** (2026-12-01T09:15:46.000Z): To Behaviour Review: behaviour-gate.mjs pass, agent review pass, typecheck, npm test, projects:test and check-css green. No UIKit image exists for this card (no visible output, or out of process / not deterministic), so the PNG gate does not apply. The checklist labels every threshold measured on UIKit, documented value or estimate; the human reads those labels and approves or sends it back.
