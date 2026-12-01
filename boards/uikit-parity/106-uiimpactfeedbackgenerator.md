---
column: in-progress
labels: [beyond-app]
updatedAt: 2026-12-01T01:56:14.000Z
kit: "src/foundation/feedback-generator.ts"
targets: "behaviour only: no probe, no PNG score"
story: "stories/components/Gestures.stories.ts → ImpactFeedback"
---
# UIImpactFeedbackGenerator

Haptic impact feedback for collisions and taps.

## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)
- [x] Threshold provenance: style raw values and default intensity 1: measured on UIKit (read)
- [x] Threshold provenance: vibration pattern ms per style: estimate (Taptic waveforms not exposed; the simulator has no Taptic Engine)
- [x] Threshold provenance: prepare() idle 2 s: estimate

## Comments

- **claude** (2026-11-30T23:47:51.000Z): Built in src/foundation/feedback-generator.ts (re-exported from src/foundation/index.ts): five styles, intensity 0-1, navigator.vibrate pattern plus uikit-haptic window event (pattern lengths are approximations of the feel). Unit tests in test/gestures.test.ts (25 cases fed with synthetic pointer sequences and a fake clock, added to npm test); story stories/components/Gestures.stories.ts. Behaviour/API only: no UIKit probe fixture and no PNG evidence, so no similarity score. typecheck, npm test, projects:test and projects:check-css pass. Not integrated into UIView.addGestureRecognizer (view.ts is not mine); use addGestureRecognizer(el, g). Existing swipe-actions, drag-and-drop and context-menu left untouched, not unified onto these recognizers. Uncommitted in the main checkout.
- **claude** (2026-12-01T01:56:14.000Z): Measured pass. UIImpactFeedbackGenerator style raw values (light 0, medium 1, heavy 2, soft 3, rigid 4) and default intensity argument 1 measured; vibration patterns (6/10/20/14/30 ms) and the 2 s idle window remain estimates. Probe: probe/Sources/Behaviour.swift (BEHAVIOUR_ONLY=1, iOS 18.2 simulator) reads public defaults into harness/behaviour-probe.json; harness/behaviour-constants.json holds each value with status and how; test/gestures.test.ts reads both and pins the kit to them (28 tests). UITouch cannot be built without private API, so nothing private (slop, begin thresholds, delays, waveforms) could be driven or read. PNG: none: haptics have no pixels. npm test (28 gesture tests), typecheck, projects:test and projects:check-css pass. Uncommitted in the main checkout.
