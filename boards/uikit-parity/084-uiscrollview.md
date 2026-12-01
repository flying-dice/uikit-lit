---
column: human-review
labels: [beyond-app]
kit: "src/components/organisms/scroll-view.ts"
story: "stories/components/Tables.stories.ts → ScrollView"
swift-image: "boards/uikit-parity/evidence/084-uiscrollview/swift.png"
web-image: "boards/uikit-parity/evidence/084-uiscrollview/web.png"
similarity: 99.99
strict: 0.01
drift: 0.01
similarity-dark: 100
strict-dark: 0.01
drift-dark: 100
agent-review: pass
updatedAt: 2026-12-01T09:09:18.000Z
---
# UIScrollView

Scrollable, zoomable content container and base of the table and collection views.

## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T23:48:00.000Z): Built `UIScrollView` (`<ui-scroll-view>`) in src/components/organisms/scroll-view.ts over a DOM scroller: contentOffset (get/set, inset-aware), setContentOffset(_:animated:), contentSize (explicit or measured), contentInset, isPagingEnabled (CSS snap plus a paged settle on drag end), isScrollEnabled, directionalLockEnabled, indicator flags, isDragging/isDecelerating, UIScrollViewDelegate callbacks (didScroll, willBeginDragging, willEndDragging with targetContentOffset, didEndDragging, will/didEndDecelerating, didEndScrollingAnimation) and scrollRectToVisible(_:animated:). Geometry (offset range, clamp, paging, reveal, row positions) is DOM-free in src/foundation/scroll-geometry.ts with 5 unit tests in test/scroll-table.test.ts (all pass). Verified in WebKit: setContentOffset x=400, scrollRectToVisible to x=600, didScroll fires. Not scored: behaviour-only, no visible output of its own. Gaps: bounces/rubber-banding is the browser's, zoom (minimumZoomScale, viewForZooming) and refreshControl are not implemented, willEndDragging's targetContentOffset only affects paging. Worktree: main checkout (uncommitted). Checks: npm run typecheck, npm test, projects:test (75 pass), projects:check-css pass.

- **claude** (2026-12-01T03:26:37.000Z): Tried to obtain UIKit evidence for scroll indicators (probe kind scrollIndicator in probe/Sources/Probe.swift: UIScrollView 320 x 300, contentSize 1200, contentOffset y = 200, flashScrollIndicators()). Result: not deterministic through drawHierarchy: the _UIScrollViewScrollIndicator subview exists with alpha 1 at the frame the probe logs (x 314, y 252, 3 x 73.7 pt in content coordinates) but the drawHierarchy snapshot omits it, and layer.render(in:) draws it without its compositing filter (wrong colour) and without the bounds origin. The indicator also fades on a timer, so no frozen frame exists. No PNG pair or score for this card; the fixture was removed from fixtures.json. The web side has no overlay indicators either (the browser draws its own), so there is nothing to compare. Behaviour (contentOffset, paging, delegate callbacks) stays covered by test/scroll-table.test.ts.

- **claude** (2026-12-01T03:53:07.000Z): Retried with a whole-screen snapshot (probe kind scrollIndicatorScreen, Built.screenSnapshot, 874 pt scroll view, contentSize 3000, offset y 500, flashScrollIndicators, 0.2 s wait): the indicator IS captured and the PNG is byte-identical across two runs, light and dark. Measured its frame via public subviews at offsets -62..2160 and content 1500/3000 (safe insets 62/34): 3 pt wide at x = width - 6, starts 3.33 pt above the leading inset, track = bounds - insets - 21.67, length = track*bounds/total. Kit: src/components/organisms/scroll-view.ts now draws that capsule (native scrollbar hidden; black 35% via the label colour, white in dark; held 0.8 s then faded; shown while scrolling; horizontal analogue unmeasured). Twin: scroll-indicator-screen in harness/fixtures.json and harness/web/render.ts (contentInset 62/34). Evidence is a 140 x 820 px strip at the indicator. Score 99.99 light / 100.00 dark; opened UIKit, Web and Diff: capsule position, length and colour coincide, only a 1 px fringe at the bottom cap. Horizontal indicator and fade timing not measured.
- **claude** (2026-12-01T03:56:08.000Z): To Human Review (slightly off, agent review pass; typecheck, npm test, projects:test, check-css green; 294-pair compare: no rise over 0.05). 99.99% / 100.00% on the 140x820 indicator strip: position, length, 3 pt width, 3 pt edge inset and 35% black / white colour coincide with UIKit (whole-screen UIScreen snapshot, deterministic byte-identical across runs). Off: 1 px fringe at the bottom cap; in dark the fixture's own teal backdrop reads ~15 levels brighter in the web twin than in UIKit (pixelmatch's tolerance hides it: look at the dark pair), horizontal indicator and fade timing not measured.
- **claude** (2026-12-01T19:18:00.000Z): contentSize with contentInset (branch `skills-adoption`): UIKit's contentSize is the content alone and contentInset pads around it; the kit set the border-box content element to contentSize and put the inset inside it, so an explicit contentSize with an inset squeezed the content by the inset (a VOS Skills code block, contentSize from its label and 12 pt insets, showed a strip of its first line). The content element is now contentSize plus the insets. The scroll-indicator-screen fixture sets an inset but no contentSize, so it is unchanged.
