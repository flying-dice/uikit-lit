---
column: in-progress
labels: [skills-adoption]
updatedAt: 2026-12-01T17:55:00.000Z
kit: "src/components/templates/split-view-controller.ts"
---
# UISplitViewController column widths

`preferredPrimaryColumnWidthFraction`, `minimumPrimaryColumnWidth`, `maximumPrimaryColumnWidth`, the same three for the
supplementary column, and the resolved `primaryColumnWidth` / `supplementaryColumnWidth`.

## Checklist

- [ ] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-12-01T17:55:00.000Z): Gap found adopting the kit in VOS Skills (branch `skills-adoption`): its design sizes the sidebar `min(280, max(200, w × 0.286))` and the content column `min(340, max(280, w × 0.34))`, which UIKit expresses as a width fraction clamped to a minimum and maximum; the kit had only fixed point widths. Added the six UIKit properties (attributes `preferred-primary-column-width-fraction` etc.) and the read-only resolved widths. A preferred width in points still wins over a fraction, as in UIKit; a fraction is of the split view's own width, re-laid out by a ResizeObserver. Defaults unchanged (320 sidebar metric, 375 supplementary), so no fixture moves. Behaviour only, not yet measured against UIKit: UIKit's own clamping of the automatic widths at narrow sizes is not probed (EST).
- **claude** (2026-12-01T18:11:08.000Z): displayModeButtonItem name (branch `skills-adoption`): the sidebar.leading button had no accessible name (an unnamed "button" in the accessibility tree of VOS Skills). It is now "Hide Sidebar" in the primary column and "Show Sidebar" in the column it moves to when the primary is hidden, as iPadOS names it.
- **claude** (2026-12-01T18:25:32.000Z): Display-mode button and overlay modes (branch `skills-adoption`): in a triple-column split at oneBesideSecondary (the supplementary beside the secondary, primary hidden) the button hid the primary again instead of showing it, because toggle() only treated secondaryOnly as hidden; and showColumn(.primary) always tiled (twoBesideSecondary) whatever the split behavior. Now toggle() asks whether the primary is visible (two-column modes in a triple split), and showColumn(.primary) follows the behavior: tile → twoBesideSecondary, overlay → twoOverSecondary, displace → twoDisplaceSecondary (oneOverSecondary / oneBesideSecondary for a double split). twoOverSecondary lays the supplementary beside the primary, both over the secondary, as the header documents, where it was under the primary. Checked in WebKit at 834 x 900 in VOS Skills: the Library and the list slide over the detail with a dim. Transition timing EST.
