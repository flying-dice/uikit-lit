---
column: human-review
labels: [bars-menus]
swift-image: "boards/uikit-parity/evidence/073-titlemenuprovider-renamedelegate-editor/swift.png"
web-image: "boards/uikit-parity/evidence/073-titlemenuprovider-renamedelegate-editor/web.png"
similarity: 99.96
strict: 0.24
drift: 0.3
similarity-dark: 99.96
strict-dark: 0.25
drift-dark: 0.72
agent-review: pass
story: "stories/components/NavigationExtras.stories.ts → TitleMenuAndRename"
updatedAt: 2026-12-01T09:09:27.000Z
---
# titleMenuProvider, renameDelegate, .editor centre items

Deferred by DESIGN.md §0 (CATALOG: §0). Used in: PG

| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/073-titlemenuprovider-renamedelegate-editor/swift.png) | ![Web](evidence/073-titlemenuprovider-renamedelegate-editor/web.png) | ![Diff](evidence/073-titlemenuprovider-renamedelegate-editor/diff.png) |
| ![UIKit dark](evidence/073-titlemenuprovider-renamedelegate-editor/swift-dark.png) | ![Web dark](evidence/073-titlemenuprovider-renamedelegate-editor/web-dark.png) | ![Diff dark](evidence/073-titlemenuprovider-renamedelegate-editor/diff-dark.png) |


## Comments

- **claude** (2026-11-30T23:43:47.000Z): Claimed from Deferred to In Progress by the backlog worker. Searched src/, harness/, test/, stories/ first: nothing built. Plan: logic model in new kit files plus tests and a story.
- **claude** (2026-11-30T23:46:46.000Z): Built UINavigationItemTitle (titleMenuProvider receives the system Rename action once a renameDelegate is set; rename state machine with shouldBeginRenaming / willBeginRenaming / shouldEndRenaming / didEndRenaming) in src/foundation/navigation-item-title.ts:1-60, wired to UINavigationItem as titleMenuProvider, renameDelegate, rename() and centerItemGroups in src/components/templates/navigation-item.ts:19-50 (centre groups go to the bar's existing center-items slot for style editor). Tests test/navigation-extras.test.ts (title menu, rename veto and commit) pass; typecheck, projects:test, projects:check-css pass. No PNG score: no UIKit probe exists for the title-menu chevron or rename field, so the visuals (menu chevron beside the title, in-place text field) are not built and no evidence was fabricated; logged gap. Story Components/Navigation extras. No fixture re-captured: only additive properties on navigation-item.ts, nav-bar-* guards not re-run.

- **claude** (2026-12-01T03:35:00.000Z): Built the visuals and measured them against UIKit (iOS 18.2 probe, WebKit kit). New probe fixtures (probe/Sources/Probe.swift navigationBar props titleMenu / rename / beginRename / openTitleMenu / itemStyle / centerGroups; harness/fixtures.json, harness/web/render.ts): nav-title-menu, nav-title-rename (real inline rename via the `rename:` action), nav-title-menu-open (menu opened through the title's context-menu interaction), nav-bar-editor (pad only: .editor with two fixed centre groups), phone and pad. Kit: ui-navigation-bar gets a title-menu chevron (17.5 pt secondarySystemFill disc 8 pt after the title, bold chevron.down in secondaryLabel; cause of the first miss was a tint-coloured glyph 0.7x too small), a rename field (34 pt tertiarySystemFill; compact width fills the bar between the 16 pt insets with the bar items hidden, regular width is 280 pt starting 7 pt left of the title; UIKit's selection colours rgb(191,208,225) / rgb(18,48,78), clear button 16.5 pt), the editor centre slot (bar items there get the same image padding and 8 pt gap as trailing items; before, B/I/U collapsed together), tapping the title presents the menu centred with the system Rename as one inline section (src/components/organisms/navigation-bar.ts, templates/view-controller.ts, templates/navigation-item.ts, foundation/navigation-item-title.ts, molecules/bar-button-item.ts). Evidence pair (pad, rows nav-title-menu / nav-title-rename / nav-bar-editor, 2128 x 552): 99.96% light, 99.96% dark. Per fixture (crop to the bar, strict >24 channel): pad title-menu 100.00 / strict 0.14, pad rename 99.90 / 0.24, pad editor 99.99 / 0.33, phone title-menu 99.89 / 0.52, phone rename 99.72 / 0.59 (remaining diff is text anti-aliasing 0.3-0.7 pt of cluster centring, selection box top 1 px); menu open (full screen) pad 99.91 / dark 99.80, phone 99.94 / dark 99.82. Gap: the menu's first inline section is 1.5 pt taller than UIKit's and WebKit capture drops the menu's shadow (menu.ts, not touched). Regression: full compare, 147 fixtures x light/dark = 294 pairs, 0 capture errors, no fixture rose (guards nav-bar-*, toolbar, search-bar* unchanged). typecheck, projects:test (75 pass), projects:check-css, test/navigation-extras.test.ts (16 pass, 3 new) pass. Story Components/Navigation extras now has a live example. Left in in-progress; worktree: main checkout, uncommitted.
- **claude** (2026-12-01T03:35:28.000Z): To Human Review (slightly off, agent review pass; typecheck, npm test, projects:test, check-css green; full 294-pair compare: no rise over 0.05). 99.96% / 99.96% (pad nav-title-menu, nav-title-rename, nav-bar-editor), strict up to 0.33% on pad and 0.59% on phone rename. Off: text anti-aliasing, 1 px selection-box edge in the rename field and chevron fringes; the rename caret blinks so it was not measured; the web menu-open section is 1.5 pt taller than UIKit's first inline section (menu.ts) and the capture drops the menu shadow.
