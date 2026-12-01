---
column: behaviour-review
labels: [beyond-app]
updatedAt: 2026-11-30T23:55:32.000Z
kit: "src/foundation/dynamic-animator.ts"
story: "stories/components/Effects.stories.ts → DynamicAnimator"
behaviour-checks: pass
kind: behaviour
agent-review: pass
---
# UIDynamicAnimator

Physics-based animation of views with gravity, collisions and springs.

## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)
- [x] Gravity, resistance, implicit damping, elasticity, attachment measured on UIKit; snap fitted (harness/behaviour-constants-2.json, test/effects.test.ts)
- [ ] Estimate: friction, collision-induced rotation, item-item collisions, density

## Comments

- **claude** (2026-11-30T23:55:32.000Z): UIDynamicAnimator with UIGravityBehavior, UICollisionBehavior (reference-bounds and segment boundaries, item-item, delegate callbacks), UIDynamicItemBehavior (elasticity, friction, density, resistance), UIAttachmentBehavior (spring and rod), UIPushBehavior, UISnapBehavior, fixed 120 Hz step, step(dt) for deterministic tests. Solver is a small axis-aligned model, not Apple's: no rotation from collisions, no polygon shapes; magnitudes follow UIKit units (1 = 1000 pt/s^2). 8 unit tests. Behaviour-only: no PNG score. Story: DynamicAnimator in stories/components/Effects.stories.ts. Checks: npm run typecheck, npm test (new test/effects.test.ts). Worktree: main checkout, uncommitted.
- **claude** (2026-12-01T02:14:06.000Z): UIKit measurement added (probe/Sources/Behaviour2.swift: a UIDynamicAnimator on a 320 x 480 reference view, a 40 pt item, view.center sampled in UIDynamicBehavior.action; data in harness/behaviour-constants-2.json, asserted in test/effects.test.ts). UIKit steps at 1/60 s; positions quantised to 1/3 pt; samples lag elapsedTime by about half a step. Measured: gravity magnitude 1 is 1000 pt/s^2 as documented (the kit had this right), but an item with no UIDynamicItemBehavior carries an implicit linear damping of about 0.1/s (1000 pt/s^2 fall reaches 4616 pt in 3.18 s, not 5140); an explicit UIDynamicItemBehavior replaces it (resistance 0 falls the full 5113 pt), and resistance r is linear damping v/(1 + r dt) (terminal speed 1000/r, e.g. 200 pt/s at 5). Fix in src/foundation/dynamic-animator.ts: damping moved into the step loop with UIDynamicAnimator.implicitResistance = 0.1 and v/(1 + k dt); UISnapBehavior now fitted to UIKit (omega 22.5 - 10.6 d rad/s, zeta 0.12 + 0.42 d for damping d; was 3 Hz, zeta 1 - 0.9 d). Worst position error vs UIKit before -> after: gravity 1 555 -> 23 pt (travel 4556 pt), gravity 2 1047 -> 45, resistance 5 22 -> 2, push instantaneous 145 -> 3, continuous 164 -> 7, snap damping 0.8 96 -> 15. Elasticity 0.5 bounce follows UIKit within 8 pt over 3 s; 0.9 within 35 pt for 1.7 s (UIKit loses more energy; Box2D contacts are softer: an e = 0 item still hops about 13 pt). Attachment spring (frequency, damping) matches within 6-21 pt of the 100 pt travel using the kit's 2 pi f, zeta = damping. Still estimates: friction, rotation from collisions, item-item collisions and density (not probed). Existing push-impulse test updated for the implicit damping. npm test, typecheck, projects:test, check-css pass. Provenance: measured on UIKit; snap fitted.
- **claude** (2026-12-01T09:14:00.000Z): Agent review: read src/foundation/dynamic-animator.ts and test/effects.test.ts (gravity, resistance, bounce, attachment and snap asserted against constants-2 096 samples). Labels truthful: gravity/resistance/implicit damping/elasticity/attachment measured, snap fitted, friction/rotation/item-item/density estimates. Known deviation stated on the card (small axis-aligned solver, elasticity 0.9 within 35 pt). PASS.
- **claude** (2026-12-01T09:15:46.000Z): To Behaviour Review: behaviour-gate.mjs pass, agent review pass, typecheck, npm test, projects:test and check-css green. No UIKit image exists for this card (no visible output, or out of process / not deterministic), so the PNG gate does not apply. The checklist labels every threshold measured on UIKit, documented value or estimate; the human reads those labels and approves or sends it back.
