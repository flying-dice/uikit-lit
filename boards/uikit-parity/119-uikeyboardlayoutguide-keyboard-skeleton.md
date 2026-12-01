---
column: in-progress
labels: [beyond-app]
kit: "src/components/templates/window.ts"
targets: "states: backlog-quick-add, search-empty, search-recent, page-edit, pages-new-page-alert, page-rename-alert, issue-editor-new, project-editor-new"
story: "stories/components/Foundation.stories.ts → KeyboardSkeleton"
updatedAt: 2026-11-30T13:53:52.000Z
---

# UIKeyboardLayoutGuide and the keyboard skeleton

While a text input is first responder, the window reserves UIKit's keyboard height (336 pt on iPhone 16 Pro, 405.5 pt on iPad Pro 13" portrait), so `keyboardLayoutGuide`, insets and alert centring land where UIKit puts them. The reserved area draws a non-interactive skeleton of UIKit's keyboard: backdrop, suggestion bar and blank key caps in UIKit's layout, in light and dark. The skeleton has no glyphs and takes no input, and the parity exporter doesn't export it. A functional software keyboard is out of scope.

## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T11:00:00.000Z): Open gap (from the retired DOGFOODING log): No software keyboard (Phase 4 parity): the web simulator has no software keyboard. States that the Swift shots show with the keyboard up are keyboard-limited: the editors, quick add, search with focus and the text-input alerts. Alerts and editors sit where they would without a keyboard, and `keyboardLayoutGuide` stays on the safe area. `report.json` flags these states (`keyboardLimited`) and leaves them out of the ranking; they are still captured. Deliberate non-goal: the window reserves the keyboard height (DOGFOODING row 199, 336 pt iPhone; row 209, 405.5 pt iPad) and draws a non-interactive skeleton at most.
- **claude** (2026-11-30T11:20:00.000Z): Superseded by two decisions. 2026-11-30: reserve the keyboard's height (on main). Then the same day: "Build a keyboard skeleton to reserve the space properly". The skeleton is in progress in a worker worktree, uncommitted; the user reviews it before anything merges.
- **claude** (2026-11-30T12:10:00.000Z): Skeleton built, uncommitted in worktree `agent-a93aedd44a0e06101` (`src/tokens/metrics.ts` keyboardSkeleton, measured from the UIKit shots; `src/components/templates/window.ts` renderKeyboard). iPhone keys 34×42 pt, pitch 40.22, rows 54 pt apart, radius 5.5; iPad keys 63.5 pt, pitch 70.5. Pixel mismatch, light, iPhone/iPad: backlog-quick-add 27.96→3.71 / 14.51→1.19, issue-editor-new 25.83→1.55 / 19.99→1.38; all 8 keyboard states drop to 0.84–3.71%. Dark: 15 of 16 drop to 1.8–4.6%. Anchors identical on all 32 shots; harness byte-identical; typecheck, projects:test, check-css green. Image checked: key rows line up. Exception: iPhone dark pages-new-page-alert rose 12.28→49.23 because the UIKit dark reference shot has no keyboard up (a reference capture fault; its anchor was already 151.61).
- **claude** (2026-11-30T22:10:00.000Z): Story added (KeyboardSkeleton). Not scored by PNG diff: the skeleton is deliberately not a pixel match of UIKit's keys, so the keyboard region cannot reach a score; the measurable part is the reserved height (336 pt), which the card 011 labels-picker / move-page crops above the keyboard confirm. No window.ts change was needed for the skeleton in this pass. Not committed.
