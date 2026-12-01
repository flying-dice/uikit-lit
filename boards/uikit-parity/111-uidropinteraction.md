---
column: behaviour-review
labels: [beyond-app]
updatedAt: 2026-11-30T23:55:32.000Z
kit: "src/components/organisms/drag-drop-interaction.ts"
story: "stories/components/Effects.stories.ts → DropInteraction"
behaviour-checks: pass
agent-review: pass
kind: behaviour
---
# UIDropInteraction

Makes a view a drop target for drag sessions.

## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)
- [x] Provenance: drop-target hit testing and UIDropProposal operations follow the documented API (documented value); no numeric constants, nothing measured on UIKit
- [x] Tests: test/effects.test.ts (enter/update/drop with items, cancel proposal and miss, canHandle, innermost target first)

## Comments

- **claude** (2026-11-30T23:55:32.000Z): UIDropInteraction (canHandle, sessionDidEnter/Update/Exit, performDrop, concludeDrop, sessionDidEnd, UIDropProposal operations) hit-tested over the registered interactions, innermost first. Same file and tests as card 110. Behaviour-only: no PNG score. Story: DropInteraction in stories/components/Effects.stories.ts. Checks: npm run typecheck, npm test (new test/effects.test.ts). Worktree: main checkout, uncommitted.
- **claude** (2026-12-01T09:14:00.000Z): Gate fix and agent review: labels added. Same file and tests as card 110; the drop-side tests cover enter/update/exit/performDrop/concludeDrop and a cancel proposal. Documented API only. PASS.
- **claude** (2026-12-01T09:15:47.000Z): To Behaviour Review: behaviour-gate.mjs pass, agent review pass, typecheck, npm test, projects:test and check-css green. No UIKit image exists for this card (no visible output, or out of process / not deterministic), so the PNG gate does not apply. The checklist labels every threshold measured on UIKit, documented value or estimate; the human reads those labels and approves or sends it back.
