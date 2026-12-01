---
column: behaviour-review
labels: [beyond-app]
updatedAt: 2026-11-30T23:55:32.000Z
kit: "src/foundation/view-property-animator.ts"
story: "stories/components/Effects.stories.ts → ViewPropertyAnimator"
behaviour-checks: pass
kind: behaviour
agent-review: pass
---
# UIViewPropertyAnimator

Interruptible, scrubbable property animations with custom timing.

## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)
- [x] Timing curves measured on UIKit (cubic control points and eased progress, damping-ratio spring parameters); asserted in test/effects.test.ts
- [ ] Estimate: negative initialVelocity springs, continueAnimation(durationFactor) on springs

## Comments

- **claude** (2026-11-30T23:55:32.000Z): UIViewPropertyAnimator over an injectable clock (rAF by default): start/pause/continue(withTimingParameters:durationFactor:)/stop/finish(at:), fractionComplete scrubbing, isReversed, delay, completions with .end/.start/.current, UICubicTimingParameters and UISpringTimingParameters. Deviation: animation blocks receive the eased progress and write properties themselves (the web cannot observe style writes); animate(el, {...}) is the declarative shortcut. 7 unit tests on a manual clock. Behaviour-only: no PNG score. Story: ViewPropertyAnimator in stories/components/Effects.stories.ts. Checks: npm run typecheck, npm test (new test/effects.test.ts). Worktree: main checkout, uncommitted.
- **claude** (2026-12-01T02:14:06.000Z): UIKit measurement added (probe/Sources/Behaviour2.swift, iOS 18.2 simulator, public API: the presentation layer sampled on a CADisplayLink at ~60 Hz plus the CAAnimation UIKit attaches; values in harness/behaviour-constants-2.json, read by test/effects.test.ts). Cubic: UICubicTimingParameters(easeIn/easeOut/easeInOut/linear and custom control points) hands CAMediaTimingFunction exactly the kit's control points and the kit curve matches the samples to 0.0006 (linear 0.005, a frame of sampling phase). Springs: the kit's response-0.5 estimate was wrong. UIKit gives UISpringTimingParameters(dampingRatio:) mass 1, stiffness (omega0 d)^2/d^2 and damping 2 z sqrt(stiffness), with zeta*omega0*d = ln(1000 z / sqrt(1 - z^2)) for z < 1 (so the spring has settled to 0.001 at the animator's duration) and z >= 1 clamped to critical (omega0 d = 9.2335); reproduced to 2e-4 against 48 measured (ratio, duration) rows. Fix: UISpringTimingParameters(dampingRatio) now derives its spring from the animator duration (UITimingCurveProvider.value(at, duration?) and springOmegaDuration() in src/foundation/view-property-animator.ts) and plays it in real time. Worst error against UIKit samples before: 0.037 (ratio 0.8); after: 0.0003 / 0.0001 / 0.0001 (0.5 / 0.8 / 1.0), 0.0005 with initialVelocity 2. Still estimates: initialVelocity < 0 (UIKit raises stiffness 80.9 to 86.3 at ratio 0.8, 0.025 error), scrub-by-curve in a paused animator, continueAnimation(durationFactor) on springs. UISpringTimingParameters(duration:bounce:) already matches UIKit (stiffness (2 pi/d)^2, damping 4 pi (1 - bounce)/d). npm test, typecheck, projects:test, check-css pass. Provenance: measured on UIKit.
- **claude** (2026-12-01T09:14:00.000Z): Agent review: read src/foundation/view-property-animator.ts and test/effects.test.ts (cubic and spring tests assert against harness/behaviour-constants-2.json 095). Labels truthful: cubic control points and damping-ratio spring are status measured in constants-2; negative initialVelocity and spring continueAnimation(durationFactor) are listed as estimates. PASS.
- **claude** (2026-12-01T09:15:46.000Z): To Behaviour Review: behaviour-gate.mjs pass, agent review pass, typecheck, npm test, projects:test and check-css green. No UIKit image exists for this card (no visible output, or out of process / not deterministic), so the PNG gate does not apply. The checklist labels every threshold measured on UIKit, documented value or estimate; the human reads those labels and approves or sends it back.
