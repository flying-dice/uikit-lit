---
column: in-progress
labels: [containers]
kit: "src/components/templates/tab-bar-controller.ts"
targets: "probe: list-sidebar, tab-bar-controller-sidebar; states: sidebar-context-menu, sidebar-settings"
commit: "ba85b81"
story: "stories/components/Navigation.stories.ts → TabsAndSidebar"
updatedAt: 2026-11-30T13:53:52.000Z
agent-review: fail
kind: png
---
# Sidebar delegate hooks (item tint, context menu), footer

Sidebar delegate hooks (item tint, context menu), footer. `tabBarController.sidebar`: `delegate.itemFor` → `UITabSidebarItem` (`content`, `contentConfiguration` / `defaultContentConfiguration()`, `accessories`), `delegate.updateItem` (Swift `update:`; the Objective-C name avoids LitElement's `upd...


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)
- [x] Provenance: no numeric constants recorded here; the sidebar's visible results are measured on UIKit in cards 004 (tab-bar-controller-sidebar, 99.92/99.87) and 006 (sidebar-project-home)
- [x] Tests: test/navigation-extras.test.ts (itemFor once per tab and default item, updateItem on selection change and reconfigureItem, custom content/accessories override, action row default tint, footer copy, contextMenuConfigurationFor by row, sidebar visibility hook); logic only, with a fake tab bar controller, no DOM

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: none (source missing). Kit class: src/components/templates/tab-bar-controller.ts:330.
- **claude** (2026-11-30T21:50:46.000Z): No UIKit image exists for the sidebar delegate hooks (itemFor / updateItem / context menu / footer); the nearest measurable pixels are card 004's tab-bar-controller-sidebar fixture (99.92/99.87) and 006's sidebar-project-home state. No similarity set for this card. Story TabsAndSidebar shows the delegate usage. Behaviour not visually measurable here.
- **claude** (2026-11-30T22:16:34.000Z): No UIKit image exists for this card: the sidebar delegate hooks (itemFor, updateItem, contextMenuConfigurationFor, footer) are behaviour, and no probe fixture or app state isolates them, so no similarity is set. Its visible results are measured on 004 (tab-bar-controller-sidebar, 99.92/99.87) and 006 (sidebar-project-home, 99.70/99.43). Story TabsAndSidebar shows the delegate usage.
- **claude** (2026-12-01T09:14:00.000Z): Agent review: FAIL for Behaviour Review. Kit and story exist and typecheck/tests/check-css are green, but no test in test/ exercises the sidebar delegate hooks (itemFor, updateItem, context menu, footer), so the behaviour the card claims is unverified beyond the TabsAndSidebar story. Also not a pure behaviour card: the hooks drive visible sidebar rows, which are scored by cards 004 and 006 in the PNG flow, and no UIKit image isolates the hooks themselves. Recommendation: keep out of Behaviour Review until a DOM-level test of the hooks exists (needs a test harness for Lit elements).
- **claude** (2026-12-01T09:30:03.000Z): Tests added for the delegate hooks in test/navigation-extras.test.ts (in npm test): UITabBarControllerSidebar driven with a fake tab bar controller and plain-object tabs. Covered: itemFor called once per tab and its item reused, default item with no delegate; updateItem on selection change and after reconfigureItem(for:) but not on creation or a plain re-render; custom contentConfiguration / accessories override the default (kept current with the tab until set; copy semantics); an action row defaults to a tinted title; footerContentConfiguration is a copy and requests a render; contextMenuConfigurationFor receives the tab of the pressed row (unknown row or no delegate gives nil, through UITabBarController.prototype.sidebarContextMenu); sidebarVisibilityWillChange runs the delegate's animations and a no-op change is silent. Not covered: how the rows render (no DOM harness). Placement: this card has visible output, measured under 004 (tab-bar-controller-sidebar, 99.92/99.87 on the board) and 006 (sidebar-project-home; sidebar-context-menu, sidebar-settings states) whose evidence in boards/uikit-parity/evidence/ is the PNG evidence for the rows these hooks drive. It stays in the PNG flow: kind png, behaviour-checks and kind behaviour removed. agent-review is not set to pass here: the card has no pair of its own to score, so a human or a PNG-flow decision is needed on whether 004/006's pairs stand in for it.
