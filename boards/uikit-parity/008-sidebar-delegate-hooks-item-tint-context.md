---
column: in-progress
labels: [containers]
kit: "src/components/templates/tab-bar-controller.ts"
targets: "probe: list-sidebar, tab-bar-controller-sidebar; states: sidebar-context-menu, sidebar-settings"
commit: "ba85b81"
story: "stories/components/Navigation.stories.ts → TabsAndSidebar"
updatedAt: 2026-11-30T13:53:52.000Z
---
# Sidebar delegate hooks (item tint, context menu), footer

Sidebar delegate hooks (item tint, context menu), footer. `tabBarController.sidebar`: `delegate.itemFor` → `UITabSidebarItem` (`content`, `contentConfiguration` / `defaultContentConfiguration()`, `accessories`), `delegate.updateItem` (Swift `update:`; the Objective-C name avoids LitElement's `upd...


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: none (source missing). Kit class: src/components/templates/tab-bar-controller.ts:330.
- **claude** (2026-11-30T21:50:46.000Z): No UIKit image exists for the sidebar delegate hooks (itemFor / updateItem / context menu / footer); the nearest measurable pixels are card 004's tab-bar-controller-sidebar fixture (99.92/99.87) and 006's sidebar-project-home state. No similarity set for this card. Story TabsAndSidebar shows the delegate usage. Behaviour not visually measurable here.
- **claude** (2026-11-30T22:16:34.000Z): No UIKit image exists for this card: the sidebar delegate hooks (itemFor, updateItem, contextMenuConfigurationFor, footer) are behaviour, and no probe fixture or app state isolates them, so no similarity is set. Its visible results are measured on 004 (tab-bar-controller-sidebar, 99.92/99.87) and 006 (sidebar-project-home, 99.70/99.43). Story TabsAndSidebar shows the delegate usage.
