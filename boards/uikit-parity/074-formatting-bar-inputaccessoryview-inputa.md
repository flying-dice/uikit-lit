---
column: human-review
labels: [bars-menus]
story: "stories/components/NavigationExtras.stories.ts → FormattingBar"
swift-image: "boards/uikit-parity/evidence/074-formatting-bar-inputaccessoryview-inputa/swift.png"
web-image: "boards/uikit-parity/evidence/074-formatting-bar-inputaccessoryview-inputa/web.png"
similarity: 99.81
strict: 0.61
drift: 0.69
similarity-dark: 99.81
strict-dark: 0.61
drift-dark: 0.69
agent-review: pass
updatedAt: 2026-12-01T09:09:27.000Z
---
# Formatting bar (inputAccessoryView, inputAssistantItem)

Deferred by DESIGN.md §0 (CATALOG: §0). Used in: IE, PG


## Comments

- **claude** (2026-11-30T23:43:47.000Z): Claimed from Deferred to In Progress by the backlog worker. Searched src/, harness/, test/, stories/ first: nothing built. Plan: logic model in new kit files plus tests and a story.
- **claude** (2026-11-30T23:46:46.000Z): Modelled UITextInputAssistantItem (leading/trailing bar button groups, allowsHidingShortcuts, layout hiding shortcuts first) and inputAccessoryView / inputView / reloadInputViews with first-responder visibility in src/foundation/input-assistant.ts:1-50. Tests in test/navigation-extras.test.ts pass. Logged gap: no functional keyboard (CLAUDE.md) and no UIKit probe of the accessory bar, so its visuals above the reserved keyboard skeleton are not built and there is no PNG score. Story Components/Navigation extras.

- **claude** (2026-12-01T03:26:13.000Z): Built the formatting bar visuals and measured them. Probe kind inputAccessory (probe/Sources/Probe.swift) puts a UIToolbar (bold, italic, underline, flexible space, Done) in a UITextView's inputAccessoryView, makes it first responder and takes a whole-screen snapshot (the accessory lives in the keyboard window); fixture input-accessory-bar (harness/fixtures.json, phone) with a web twin in harness/web/render.ts. UIKit's hardware-keyboard layout leaves the accessory alone at the screen's bottom edge: 44 pt, no home-indicator padding, so no keyboard keys are in the measurement (CLAUDE.md: no simulated keyboard). Kit: <ui-input-accessory-bar> (src/components/organisms/input-accessory-bar.ts), a bottom-docked ui-toolbar shown while its UIResponderInputAccessory is first responder; the toolbar's material already matched (246,248,246 / 18,18,18), glyph spacing needed image items 26.7 pt apart (margin -6.6 px) and the bottom bar position for the vertical centre. Evidence 074-formatting-bar-inputaccessoryview-inputa = the 44 pt bar crop. Looked at UIKit, Web and Diff in both appearances. Measured: 99.81% light / 99.81% dark, strict 0.61% (glyph fringe on B/I/U and Done). Not measured: the UITextInputAssistantItem shortcut bar (undo/redo/paste above a software keyboard on phone) because that only exists with a software keyboard, which the simulator hides under a hardware keyboard and the kit does not build; UITextInputAssistantItem stays a logic model (layout hides shortcuts first). Story Components/Navigation extras: FormattingBar is now live (bar over a text view). Files: src/components/organisms/input-accessory-bar.ts, organisms/index.ts, harness/web/render.ts, stories/components/NavigationExtras.stories.ts. Regression: full capture 147 fixtures (phone 67, pad 80), 0 capture errors after one retry round, 268 light/dark pairs compared to f4: no rise over 0.05 except alert-two-actions dark 0.02 -> 0.10 (+0.08), an alert-controller.ts fixture this card does not touch (that file is modified by another worker); typecheck clean for these files (only system-picker-views.ts errors, another worker's), projects:test 75/75, projects:check-css clean, npm test passes.
- **claude** (2026-12-01T03:31:45.000Z): To Human Review (slightly off, agent review pass; checks green). 99.81% / 99.81%, strict 0.61%, the 44 pt input accessory bar at the screen's bottom edge (hardware-keyboard layout, no keys measured). Off: the italic I and underline glyph fringes. Not measured: the UITextInputAssistantItem shortcut bar (undo/redo/paste), which only exists with a software keyboard (CLAUDE.md: not built), so it stays a logic model.
