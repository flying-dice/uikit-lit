---
column: behaviour-review
labels: [beyond-app]
updatedAt: 2026-12-01T01:56:14.000Z
kit: "src/foundation/gesture-recognizer.ts"
targets: "behaviour only: no probe, no PNG score"
story: "stories/components/Gestures.stories.ts → LongPress"
behaviour-checks: pass
kind: behaviour
agent-review: pass
---
# UILongPressGestureRecognizer

Recognises a press held for a minimum duration.

## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)
- [x] Threshold provenance: minimumPressDuration 0.5 s, allowableMovement 10 pt, taps 0, touches 1: measured on UIKit (read)

## Comments

- **claude** (2026-11-30T23:47:51.000Z): Built in src/foundation/gesture-recognizer.ts (re-exported from src/foundation/index.ts): minimumPressDuration 0.5 s, allowableMovement 10 pt, numberOfTouchesRequired; began/changed/ended. Unit tests in test/gestures.test.ts (25 cases fed with synthetic pointer sequences and a fake clock, added to npm test); story stories/components/Gestures.stories.ts. Behaviour/API only: no UIKit probe fixture and no PNG evidence, so no similarity score. typecheck, npm test, projects:test and projects:check-css pass. Not integrated into UIView.addGestureRecognizer (view.ts is not mine); use addGestureRecognizer(el, g). Existing swipe-actions, drag-and-drop and context-menu left untouched, not unified onto these recognizers. Uncommitted in the main checkout.
- **claude** (2026-12-01T01:56:14.000Z): Measured pass. minimumPressDuration 0.5 s, allowableMovement 10 pt, numberOfTapsRequired 0, numberOfTouchesRequired 1 measured. Probe: probe/Sources/Behaviour.swift (BEHAVIOUR_ONLY=1, iOS 18.2 simulator) reads public defaults into harness/behaviour-probe.json; harness/behaviour-constants.json holds each value with status and how; test/gestures.test.ts reads both and pins the kit to them (28 tests). UITouch cannot be built without private API, so nothing private (slop, begin thresholds, delays, waveforms) could be driven or read. PNG: none: a recognizer draws nothing. npm test (28 gesture tests), typecheck, projects:test and projects:check-css pass. Uncommitted in the main checkout.
- **claude** (2026-12-01T09:14:00.000Z): Agent review: read src/foundation/gesture-recognizer.ts and test/gestures.test.ts (28 tests, all in npm test, synthetic pointer sequences and a fake clock). Checklist labels checked against harness/behaviour-constants.json and behaviour-probe.json: every "measured on UIKit" value is a status:measured entry there, every private threshold is status:estimate. Long press 0.5 s / 10 pt / taps 0 / touches 1 are status:measured. Tests cover begin at 0.5 s, early lift, movement. PASS.
- **claude** (2026-12-01T09:15:46.000Z): To Behaviour Review: behaviour-gate.mjs pass, agent review pass, typecheck, npm test, projects:test and check-css green. No UIKit image exists for this card (no visible output, or out of process / not deterministic), so the PNG gate does not apply. The checklist labels every threshold measured on UIKit, documented value or estimate; the human reads those labels and approves or sends it back.
