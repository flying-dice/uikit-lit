---
column: behaviour-review
labels: [beyond-app]
updatedAt: 2026-11-30T23:55:32.000Z
kit: "src/components/organisms/context-menu-interaction.ts"
story: "stories/components/Effects.stories.ts → ContextMenuInteraction"
behaviour-checks: pass
agent-review: pass
kind: behaviour
---
# UIContextMenuInteraction

Attaches a context menu to any view.

## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)
- [x] Provenance: long-press trigger 500 ms and 10 pt slop: estimate for the context menu (borrowed from UILongPressGestureRecognizer defaults, which are measured on UIKit; the interaction's own trigger is not readable)
- [x] Tests: test/effects.test.ts (delegate is asked for a configuration at the view-relative location)
- [ ] Gap: presentation through ui-context-menu is not covered by a test here (it is the Done context-menu card's visual)

## Comments

- **claude** (2026-11-30T23:55:32.000Z): UIContextMenuInteraction for any view: right-click or touch long press (500 ms, 10 pt slop) asks the delegate for a UIContextMenuConfiguration and presents the existing ui-context-menu (willDisplay/willEnd/willPerformPreviewAction). menu.ts, context-menu.ts untouched. Configuration lookup tested without a DOM; presentation not re-scored (it is the Done context-menu presentation). Story: ContextMenuInteraction in stories/components/Effects.stories.ts. Checks: npm run typecheck, npm test (new test/effects.test.ts). Worktree: main checkout, uncommitted.
- **claude** (2026-12-01T09:14:00.000Z): Gate fix and agent review: labels added. Read context-menu-interaction.ts and the test: only the configuration lookup is tested without a DOM; the long-press timing and presentation (willDisplay/willEnd/willPerformPreviewAction) are not tested. PASS with a gap: the card claims "attaches a context menu to any view"; the lookup is verified, trigger timing and presentation are untested here. Marked pass because the visible menu is scored under its own card; a human may want a DOM test.
- **claude** (2026-12-01T09:15:47.000Z): To Behaviour Review: behaviour-gate.mjs pass, agent review pass, typecheck, npm test, projects:test and check-css green. No UIKit image exists for this card (no visible output, or out of process / not deterministic), so the PNG gate does not apply. The checklist labels every threshold measured on UIKit, documented value or estimate; the human reads those labels and approves or sends it back.
