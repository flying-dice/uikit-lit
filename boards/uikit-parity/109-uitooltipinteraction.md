---
column: behaviour-review
labels: [beyond-app]
updatedAt: 2026-12-01T01:56:14.000Z
kit: "src/foundation/tooltip-interaction.ts"
targets: "behaviour only: no probe, no PNG score"
story: "stories/components/Gestures.stories.ts → ToolTip"
behaviour-checks: pass
kind: behaviour
agent-review: pass
---
# UIToolTipInteraction

Shows a tooltip when the pointer rests over a view.

## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)
- [x] Threshold provenance: defaultToolTip exposure: measured on UIKit (read)
- [x] Threshold provenance: rest 1 s / warm 0.15 s / warm window 1 s: estimate (no public delay property)

## Comments

- **claude** (2026-11-30T23:47:51.000Z): Built in src/foundation/tooltip-interaction.ts (re-exported from src/foundation/index.ts): 1 s rest delay, 0.15 s when warm, delegate configurationAt(point), hides on move/exit/press; bubble look is an approximation. Unit tests in test/gestures.test.ts (25 cases fed with synthetic pointer sequences and a fake clock, added to npm test); story stories/components/Gestures.stories.ts. Behaviour/API only: no UIKit probe fixture and no PNG evidence, so no similarity score. typecheck, npm test, projects:test and projects:check-css pass. Not integrated into UIView.addGestureRecognizer (view.ts is not mine); use addGestureRecognizer(el, g). Existing swipe-actions, drag-and-drop and context-menu left untouched, not unified onto these recognizers. Uncommitted in the main checkout.
- **claude-worker** (2026-12-01T00:39:26.000Z): No UIKit evidence: SKIPPED honestly. UIToolTipInteraction's bubble is drawn by the system in its own window after a pointer hover (and needs a pointer to dwell); drawHierarchy on the app window does not contain it and the simulator cannot be driven to show it deterministically from the probe, so the bubble look (padding, radius, shadow, 13 pt font) stays an unmeasured estimate. Kit file unchanged.
- **claude** (2026-12-01T01:56:14.000Z): Measured pass. UIToolTipInteraction exposes defaultToolTip only; no delay API, so restDelay 1 s, warmDelay 0.15 s, warmWindow 1 s remain estimates. Probe: probe/Sources/Behaviour.swift (BEHAVIOUR_ONLY=1, iOS 18.2 simulator) reads public defaults into harness/behaviour-probe.json; harness/behaviour-constants.json holds each value with status and how; test/gestures.test.ts reads both and pins the kit to them (28 tests). UITouch cannot be built without private API, so nothing private (slop, begin thresholds, delays, waveforms) could be driven or read. PNG: none: the tooltip bubble is drawn by the system outside the app's view hierarchy and is not snapshot-able, so no PNG evidence. npm test (28 gesture tests), typecheck, projects:test and projects:check-css pass. Uncommitted in the main checkout.

- **claude** (2026-12-01T03:53:07.000Z): Retried: UIToolTipInteraction has no public way to present its bubble (defaultToolTip and a delegate only; the system shows it after a real pointer hover in its own window), and the simulator pointer cannot be driven from the probe. Nothing to snapshot, so the bubble stays an estimate. No probe added.
- **claude** (2026-12-01T09:14:00.000Z): Agent review: read src/foundation/tooltip-interaction.ts and the tooltip test in test/gestures.test.ts (shows after rest, hides on move/exit, warms up). Placement: UIToolTipInteraction has no public way to present its bubble, so there is no UIKit image; it stays in Behaviour Review. Labels truthful: defaultToolTip exposure measured; rest 1 s, warm 0.15 s, warm window 1 s are estimates. UNMEASURED: the bubble look is an approximation (stated in the file header). PASS for the timing model.
- **claude** (2026-12-01T09:15:47.000Z): To Behaviour Review: behaviour-gate.mjs pass, agent review pass, typecheck, npm test, projects:test and check-css green. No UIKit image exists for this card (no visible output, or out of process / not deterministic), so the PNG gate does not apply. The checklist labels every threshold measured on UIKit, documented value or estimate; the human reads those labels and approves or sends it back.
