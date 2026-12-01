---
column: in-progress
labels: [beyond-app]
updatedAt: 2026-11-30T23:55:32.000Z
kit: "src/components/organisms/drag-drop-interaction.ts"
story: "stories/components/Effects.stories.ts → DragInteraction"
---
# UIDragInteraction

Makes a view a drag source across views and apps.

## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T23:55:32.000Z): UIDragInteraction for any view (itemsForBeginning, sessionWillBegin/DidEnd, allowsMoveOperation): mouse drags after 4 pt, touch after a 350 ms long press, translucent clone follows the pointer, Escape cancels. State machine (DragCoordinator) is DOM-free and tested; also exercised in real WebKit (pointer down, move, up over a drop target: performDrop then end:copy). Reuses NSItemProvider/UIDragItem shapes from drag-and-drop.ts (type-only). Behaviour-only: no PNG score. Story: DragInteraction in stories/components/Effects.stories.ts. Checks: npm run typecheck, npm test (new test/effects.test.ts). Worktree: main checkout, uncommitted.
