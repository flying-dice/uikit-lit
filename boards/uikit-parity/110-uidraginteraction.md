---
column: behaviour-review
labels: [beyond-app]
updatedAt: 2026-11-30T23:55:32.000Z
kit: "src/components/organisms/drag-drop-interaction.ts"
story: "stories/components/Effects.stories.ts → DragInteraction"
behaviour-checks: pass
agent-review: pass
kind: behaviour
---
# UIDragInteraction

Makes a view a drag source across views and apps.

## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)
- [x] Provenance: mouse drag start slop 4 pt, touch lift 350 ms and touch slop 10 pt: estimate (UIDragInteraction exposes none of these publicly; not probed)
- [x] Tests: test/effects.test.ts (drag over a drop target end to end, empty items cancel, delegate/escape handling) and a real WebKit pointer run noted in the first entry

## Comments

- **claude** (2026-11-30T23:55:32.000Z): UIDragInteraction for any view (itemsForBeginning, sessionWillBegin/DidEnd, allowsMoveOperation): mouse drags after 4 pt, touch after a 350 ms long press, translucent clone follows the pointer, Escape cancels. State machine (DragCoordinator) is DOM-free and tested; also exercised in real WebKit (pointer down, move, up over a drop target: performDrop then end:copy). Reuses NSItemProvider/UIDragItem shapes from drag-and-drop.ts (type-only). Behaviour-only: no PNG score. Story: DragInteraction in stories/components/Effects.stories.ts. Checks: npm run typecheck, npm test (new test/effects.test.ts). Worktree: main checkout, uncommitted.
- **claude** (2026-12-01T09:14:00.000Z): Gate fix and agent review: labels added. Read drag-drop-interaction.ts (DragCoordinator is DOM-free) and the three drag/drop tests in test/effects.test.ts: enter/update/drop/end sequence, cancel on no items, canHandle/disabled/move restriction, Escape. Nothing on this card is measured on UIKit; the thresholds are estimates and the drag preview look (0.8 opacity clone, shadow) is unmeasured. PASS for behaviour; thresholds are guesses and labelled so.
- **claude** (2026-12-01T09:15:47.000Z): To Behaviour Review: behaviour-gate.mjs pass, agent review pass, typecheck, npm test, projects:test and check-css green. No UIKit image exists for this card (no visible output, or out of process / not deterministic), so the PNG gate does not apply. The checklist labels every threshold measured on UIKit, documented value or estimate; the human reads those labels and approves or sends it back.
