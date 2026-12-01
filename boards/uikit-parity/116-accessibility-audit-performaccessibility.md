---
column: in-progress
labels: [beyond-app]
story: "stories/components/System.stories.ts → AccessibilityAudit"
updatedAt: 2026-11-30T23:46:18.000Z
---
# Accessibility audit (performAccessibilityAudit equivalent)

Accessibility audit tooling: the Swift M6 runs Xcode's `performAccessibilityAudit` on 13 screens, light and dark. The kit has no counterpart, so the web M6 checks the VoiceOver twins and announcements by hand. An axe-core pass over the same screens would be the web equivalent; it is not wired up.

## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T11:00:00.000Z): Open gap (from the retired DOGFOODING log): Accessibility audit tooling: the Swift M6 runs Xcode's `performAccessibilityAudit` on 13 screens, light and dark. The kit has no counterpart, so the web M6 checks the VoiceOver twins and announcements by hand. An axe-core pass over the same screens would be the web equivalent; it is not wired up.

- **claude** (2026-11-30T23:46:18.000Z): Built performAccessibilityAudit(root, options): walks the tree through shadow roots and reports elementDescription (no name), hitRegion (<44 pt), trait, parentChild and contrast (WCAG AA) issues with an ignore filter. Unit-tested against a fake tree; contrast maths checked against WCAG. Gap: not yet run across the 13 Swift M6 screens in a browser, and the trait/parentChild checks are heuristics. Behaviour only: no PNG score. Files: src/foundation/accessibility-audit.ts, test/system.test.ts (in `npm test`), stories/components/System.stories.ts. npm test, typecheck, projects:test and projects:check-css pass. No visual probe or PNG score: this is OS UI / non-visual API, so there is no UIKit snapshot to diff. Worktree: main checkout (uncommitted).
- **claude** (2026-12-01T02:14:06.000Z): Not measurable on UIKit by a probe: accessibility audit tooling (Xcode, not an in-app value); no value is readable through public API in this runtime, so constants in this card remain estimates/documented behaviour (see harness/behaviour-constants-2.json notMeasurable).
