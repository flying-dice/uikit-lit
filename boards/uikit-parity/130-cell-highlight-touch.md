---
column: in-progress
labels: [skills-adoption]
updatedAt: 2026-12-02T00:30:00.000Z
kit: "src/components/molecules/collection-view-list-cell.ts"
---
# Cell highlight follows UIKit: shouldHighlightItemAt and delayed touches

collectionView(_:shouldHighlightItemAt:) and allowsSelection gate the touch-down highlight; a finger highlights a row only after resting 150 ms (UIScrollView.delaysContentTouches), so a scroll never flashes the row it starts on.

## Checklist

- [ ] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-12-02T00:30:00.000Z): Gap found in VOS Skills on a real iPhone: every list row lit up the instant a finger landed, including rows that do nothing (properties, the Markdown body, the segmented row, form rows) and rows a scroll started on. The kit had no shouldHighlightItemAt and ignored allowsSelection for the highlight. Now: UICollectionViewDelegate.shouldHighlightItemAt (false: no highlight and so no selection, as UIKit), allowsSelection false without a primary action gives no highlight, and touch pointers highlight after 150 ms unless the finger moves or lifts first (a quick tap still highlights and selects on lift). Mouse and pen highlight at once. Grid cells honour the same gate. No kit DOM test harness for cells; covered by VOS Skills ui/touch.ui.ts.
