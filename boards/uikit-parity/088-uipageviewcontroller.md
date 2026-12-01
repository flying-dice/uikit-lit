---
column: human-review
agent: claude-worker
labels: [beyond-app]
story: "stories/components/Pickers.stories.ts → PageViewController"
updatedAt: 2026-12-01T09:10:24.000Z
swift-image: "boards/uikit-parity/evidence/088-uipageviewcontroller/swift.png"
web-image: "boards/uikit-parity/evidence/088-uipageviewcontroller/web.png"
similarity: 99.89
strict: 0.29
drift: 0.31
similarity-dark: 99.87
strict-dark: 0.36
drift-dark: 0.4
---
# UIPageViewController

Container that pages between view controllers by swipe or scroll.

## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude-worker** (2026-11-30T23:48:38.000Z): UIPageViewController built (scroll style; pageCurl falls back to scroll): <ui-page-view-controller> with dataSource before/after, delegate willTransitionTo/didFinishAnimating, setViewControllers(direction, animated), horizontal or vertical swipe via Pointer Events with Web Animations, rubber-band at the ends, page control from presentationCount/Index. Model tested in test/pickers.test.ts:58-78; initial render looked at in WebKit, swipe interaction not driven. Page control colours are my choice, no UIKit probe, no PNG score. Files: src/components/templates/page-view-controller.ts:1, src/foundation/page-model.ts:1; story stories/components/Pickers.stories.ts. Checks: npm test (pickers.test.ts added to the script), projects:test 75/75, projects:check-css clean; npm run typecheck has no errors in these files (remaining errors are other workers' drag-and-drop files). Card left in in-progress.
- **claude-worker** (2026-12-01T00:39:26.000Z): UIKit probe fixture page-view-controller added (UIPageViewController scroll style, 4 pages, presentationIndex 2); evidence is that fixture. Found: UIKit's own page control uses white indicators (white at 45% for the others) in both appearances, so it is invisible on a light page; the kit had overridden them with label colours (black dots). Removed the override; control also sits on the view's bottom edge (was 8 pt above). Also pages are laid out 24 pt short of the bottom when the control is shown (a centred label sits 12 pt higher). Files: src/components/templates/page-view-controller.ts. Measured: 99.89% light / 99.87% dark (before 99.49 / 99.30, which had hidden the wrong dots); strict 0.29% / 0.36%, residual is label glyph fringe. Looked at images in both appearances.
- **claude** (2026-12-01T00:45:53.000Z): To Human Review (slightly off, agent review pass after opening UIKit | Web | Diff light and dark; typecheck, projects:test, check-css green). 99.89% / 99.87%, strict 0.29% / 0.36%: page control now on the bottom edge with UIKit's white indicators (invisible on a light page); 1 px column offsets remain. First UIKit probe fixtures for this component were added by the probe worker; earlier values were estimates.
- **claude** (2026-12-01T02:14:06.000Z): UIKit introspection added (probe/Sources/Behaviour2.swift; card left in human-review, no kit change): UIPageViewController (.scroll, interPageSpacing 10) is a single paging _UIQueuingScrollView, isPagingEnabled, bounces, decelerationRate 0.998 (normal), frame 412 x 874 at x = -5 (page width + spacing, centred), contentSize 3 pages wide (1236) with contentOffset.x at the middle page (412): matches the kit's page model (previous/current/next with spacing). The swipe-completion threshold is decided inside UIKit's paging deceleration (velocity and distance) and is not observable without touches: it stays an ESTIMATE. Data in harness/behaviour-constants-2.json. Provenance: structure measured on UIKit; threshold estimate.
