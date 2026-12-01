---
column: in-progress
labels: [beyond-app]
updatedAt: 2026-11-30T23:55:32.000Z
kit: "src/components/organisms/context-menu-interaction.ts"
story: "stories/components/Effects.stories.ts → ContextMenuInteraction"
---
# UIContextMenuInteraction

Attaches a context menu to any view.

## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T23:55:32.000Z): UIContextMenuInteraction for any view: right-click or touch long press (500 ms, 10 pt slop) asks the delegate for a UIContextMenuConfiguration and presents the existing ui-context-menu (willDisplay/willEnd/willPerformPreviewAction). menu.ts, context-menu.ts untouched. Configuration lookup tested without a DOM; presentation not re-scored (it is the Done context-menu presentation). Story: ContextMenuInteraction in stories/components/Effects.stories.ts. Checks: npm run typecheck, npm test (new test/effects.test.ts). Worktree: main checkout, uncommitted.
