---
column: human-review
labels: [controls-text]
kit: "src/foundation/attributed-string.ts"
targets: "probe: none; states: issue-detail, page-read"
swift-image: "boards/uikit-parity/evidence/068-nsattributedstring-markdown-rendering-te/swift.png"
web-image: "boards/uikit-parity/evidence/068-nsattributedstring-markdown-rendering-te/web.png"
similarity: 99.96
strict: 0.56
drift: 0.65
similarity-dark: 99.96
strict-dark: 0.56
drift-dark: 0.65
agent-review: pass
story: "stories/components/Foundation.stories.ts → AttributedText"
commit: "ba85b81"
updatedAt: 2026-12-01T09:09:27.000Z
---
# NSAttributedString markdown rendering (text styles

NSAttributedString markdown rendering (text styles, links, code background). `NSAttributedString` / `NSMutableAttributedString` / `NSParagraphStyle` with font, colours, link, underline / strikethrough, paragraph indents and spacing, heading level. Both apps build it from markdown; `UITextView` re...


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/068-nsattributedstring-markdown-rendering-te/swift.png) | ![Web](evidence/068-nsattributedstring-markdown-rendering-te/web.png) | ![Diff](evidence/068-nsattributedstring-markdown-rendering-te/diff.png) |
| ![UIKit dark](evidence/068-nsattributedstring-markdown-rendering-te/swift-dark.png) | ![Web dark](evidence/068-nsattributedstring-markdown-rendering-te/web-dark.png) | ![Diff dark](evidence/068-nsattributedstring-markdown-rendering-te/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: app state issue-detail. Kit class: src/foundation/attributed-string.ts:82.
- **claude** (2026-11-30T12:30:00.000Z): Moved tight → close: the PNG diff is now the only parity check, and this card's light similarity is 98.23% (Close ≥ 95, Tight ≥ 99).
- **claude** (2026-11-30T22:10:00.000Z): Re-measured against probe fixture `label-lines` (WebKit): light/dark similarity 99.72/99.72%, strict (any channel >24) 0.973/0.973%. NSAttributedString run/attribute/replace operations tested. Pair is label-lines. Looked at images: text matches; strict diff is the second line of the 2nd and last labels one device pixel (1/3 pt) high, the same 1/64 line-height flooring as card 062, plus the root 818 vs 816 px. Not fixable in attributed-string.ts. Evidence is the nearest probe fixture (framed with the fixture clipPad, WebKit). Tests: test/foundation.test.ts (npm test). Story: stories/components/Foundation.stories.ts. Checks: typecheck, projects:test (75/75), projects:check-css, foundation tests pass. Not committed.
- **claude** (2026-11-30T22:40:00.000Z): trait-variables.ts now rounds the emitted text-style line heights (--ui-font-*, --ui-line-height-*) to the nearest 1/64 pt (WebKit LayoutUnit); a device-pixel height like 20.333 is otherwise floored to 20.328 anyway. Tried ceil-to-1/64: label-styles reached 99.99% / strict 0.15% (root 246.08 pt), but phone button-filled-image rose 0 to 0.11 (34.344 vs 34.333 pt crosses the harness clip's rounding), so ceil was dropped for round-to-nearest: no fixture up. Full compare (248 pairs, 0 capture errors, vs final-report summary): none up >0.05; list-prominent-header, search-bar-cancel, tab-bar, content-unavailable down (other workers and the title3 fix). Pad list-sidebar, tab-bar-controller, phone action-sheet, sheet-* unchanged. 068 stays 99.72%, strict 0.97%: two labels' second lines sit one device pixel high and the root is 816 vs 818 px, the same whole-point clip rounding as 062.
- **claude** (2026-11-30T22:52:02.000Z): Same harness clip fix as 062 (see there); nearest-1/64 line heights kept. label-lines phone now 818 px tall like UIKit (was 816). Light/dark 99.97%, strict 0.728% (above the 0.25% target). Looked at the images: only the second lines of the two labels whose font is not a text style (UIFont.systemFont 17 and 13, CTFontRegularUsage) sit 1 device px off; every other line matches. Cause: src/foundation/font.ts:128 emits line-height round(up, Npx, 1px/scale), and 20.287 rounded up to 1/3 pt (20.333) is not a WebKit 1/64 unit, so it is floored to 20.328 (UIKit 20.333). Fix belongs in font.ts (apply the same 1/64 rounding), not owned by this worker.
- **claude** (2026-11-30T23:20:00.000Z): Worker (label.ts, shared.ts, uncommitted). The 17 pt / 13 pt systemFont labels (no leading) were laid out with `round(up, lineHeight, 1px/3)` per line (20.333 pitch), but UILabel rounds the whole block: ceil(n x 20.287) and keeps the fractional 20.287 pitch between lines. So the second line sat 61 px below the first instead of 60. Tried round-up to 1/64 in font.ts first: no change (20.333 x 3 lines lays out as 61.0 already; 20.34375 makes 61.03), dropped. Fix: wrappingLineCSS gives a no-leading font its exact line-height, and ui-label sets the block's end margin from the laid-out line count (ceil(n x lineHeight) to device pixels, ResizeObserver for reflow). label-lines: 99.96% light/dark (was 99.97), strict 0.728% to 0.559%, size 996x818 on both. Images: all lines match except the first line of the last label (13 pt), 1 device px high from the 0.06 pt sub-pixel accumulated over the text-style labels above it (62's 1/64 heights); not chased. Full compare (248 pairs, vs f2-report): none up >0.05 (label-lines pad 0.24 to 0.13); phone alert-three-actions dark showed 0.21 in two full runs but 0.02 when captured alone (capture flake under load). typecheck, projects:test 75/75, check-css pass.
- **claude** (2026-11-30T23:20:51.000Z): Coordinator review: opened UIKit | Web | Diff sheet (light and dark): every line matches except one 1 px high line (13 pt label), the rest is glyph fringes; 99.96% / 99.96%. Moved to Done under the standing auto-Done rule; approved-by left empty.
- **claude** (2026-12-01T09:12:26.000Z): Moved back from Done to Human Review. I moved it under the loose bar; the board's Done gate now requires strict <= 0.3% and drift <= 2% (any channel differing by more than 24 / 8 levels) as well as >= 99.9% similarity, and this card reads strict 0.56% / 0.56% and drift 0.65% / 0.65% (light / dark). The human decides.
