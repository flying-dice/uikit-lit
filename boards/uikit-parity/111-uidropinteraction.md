---
column: in-progress
labels: [beyond-app]
updatedAt: 2026-11-30T23:55:32.000Z
kit: "src/components/organisms/drag-drop-interaction.ts"
story: "stories/components/Effects.stories.ts → DropInteraction"
---
# UIDropInteraction

Makes a view a drop target for drag sessions.

## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T23:55:32.000Z): UIDropInteraction (canHandle, sessionDidEnter/Update/Exit, performDrop, concludeDrop, sessionDidEnd, UIDropProposal operations) hit-tested over the registered interactions, innermost first. Same file and tests as card 110. Behaviour-only: no PNG score. Story: DropInteraction in stories/components/Effects.stories.ts. Checks: npm run typecheck, npm test (new test/effects.test.ts). Worktree: main checkout, uncommitted.
