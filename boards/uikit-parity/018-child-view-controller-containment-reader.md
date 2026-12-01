---
column: human-review
labels: [containers]
kit: "src/components/templates/view-controller.ts"
targets: "probe: none; states: page-read, page-edit"
swift-image: "boards/uikit-parity/evidence/018-child-view-controller-containment-reader/swift.png"
web-image: "boards/uikit-parity/evidence/018-child-view-controller-containment-reader/web.png"
similarity: 99.9
strict: 0.23
drift: 0.58
similarity-dark: 99.74
strict-dark: 0.41
drift-dark: 10.03
agent-review: pass
story: "stories/components/Presentation.stories.ts → ChildContainment"
commit: "ba85b81"
updatedAt: 2026-12-01T09:09:27.000Z
---
# Child view-controller containment (reader ⇄ editor cross-dissolve)

Child view-controller containment (reader ⇄ editor cross-dissolve). `addChild`, `removeFromParent`, `willMove` / `didMove(toParent:)`, `childViewControllers` / `parentViewController` (`children` / `parent` collide with DOM names), `transition(from:to:duration:options:)` with cross-dissolve; child...


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/018-child-view-controller-containment-reader/swift.png) | ![Web](evidence/018-child-view-controller-containment-reader/web.png) | ![Diff](evidence/018-child-view-controller-containment-reader/diff.png) |
| ![UIKit dark](evidence/018-child-view-controller-containment-reader/swift-dark.png) | ![Web dark](evidence/018-child-view-controller-containment-reader/web-dark.png) | ![Diff dark](evidence/018-child-view-controller-containment-reader/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: app state page-read. Kit class: src/components/templates/view-controller.ts:38.
- **claude** (2026-11-30T21:37:30.000Z): Re-measured with WebKit page-read shot cropped from the nav bar to the tab bar: light 98.04% / dark 97.94%, strict 4.34% / 4.50%. Looked at the images: header, headings, bullets and links agree; the defect is the `- [ ]` / `- [x]` rows: the NSTextAttachment checkbox plus tab drops the item text to the next line in the web (UIKit keeps the checkbox inline at the hanging indent), pushing the last rows 1 line down. Cause is in the attachment/tab-stop layout of src/components/atoms/text-view.ts (renderAttachment, shared.ts attachmentBoundsCSS), not view-controller.ts, so not fixed here. Body text also sits about 0.5 pt low (1 css px), also text-view. addChild/transition code in view-controller.ts is unchanged. Added story ChildContainment.
- **claude** (2026-11-30T22:08:52.000Z): Worker (text-view.ts, shared.ts, uncommitted). Checkbox rows: after an atomic inline a tab's advance wraps the item text; a hanging marker now spans the hanging distance and its tab is dropped. Plus the per-font leading/2 lift. Re-scored on the card's crop (y 150, 2470 px): light 99.87% / dark 99.70%, strict 0.86% / 1.07% (was 98.04% / 97.94%, 4.34% / 4.50%). Images: checkbox rows, bullets and headings agree; left over is the 'Open questions' heading and the checkbox glyphs about 1 px off.
- **claude** (2026-11-30T22:40:38.000Z): Worker 2 (text-view.ts, uncommitted). Checkbox attachments without bounds were laid out as 1.15em boxes at vertical-align -0.2em, 1 pt below UIKit's; now a symbol image keeps UIImage.size and sits on the baseline by baselineOffsetFromBottom (TextKit's rule): checkbox glyphs measure exactly the same rows as UIKit (y 1227-1271, 1304-1349 px). Re-scored on the card's crop: light 99.88% / dark 99.72%, strict 0.82% / 1.03% (was 99.87 / 99.70). Left: the 'Open questions' (title3) line sits 1 px high and the rows after it 1 px low (0.33 pt, title3 pitch 25 = 23.867 + 1.133 leading; title1/2 headings match exactly), and in dark the tab bar (Recent icon colour, top line) which is tab-bar.ts, not this card.
- **claude** (2026-11-30T23:20:30.000Z): Worker (text-view.ts, shared.ts, uncommitted). Cause was not title3 rounding: the heading is `UIFont.systemFont(20, semibold)` (MarkdownRenderer), a font with no leading, in two ways. (1) Each run's `font:` shorthand reset line-height to the ceil'd 24 pt over the paragraph strut, so the line box was taller than TextKit's 23.867: runs in the paragraph's largest font now take `line-height: inherit`, and the strut pitch is always lineHeight + leading. Rows after the heading now match (1229 / 1304 px). (2) TextKit sets the baseline a device pixel lower than the CSS half-leading does (ascender 19.04 pt, 57.1 px rounds to 58; footnote 37.1 to 38); paragraphStrutCSS lifts by round(ceil(asc) - asc) px minus leading / 2 (body, ascender 48.6 px, stays 0). Breadcrumb lines (footnote) were the same 1 px high and now match. Re-scored on the card's crop (WebKit, VH=1599 ALIGN=1): light 99.90% / dark 99.74%, strict 0.228% / 0.406% (was 0.82 / 1.03). Looked at the images: every text row's ink starts on the same px row as UIKit; what is left is the nav bar (back chevron and title, 1 px) and the tab bar, not this card. Full compare (248 pairs, vs f2-report): none up >0.05. typecheck, projects:test 75/75, check-css pass. Rule for the ascender is empirical (3 fonts), not derived from TextKit.
- **claude** (2026-12-01T00:01:28.000Z): Worker 3: checked, nothing in my files remains. The residual (nav bar back chevron / title 1 px, dark tab bar) is navigation-bar.ts / tab-bar.ts, not text-view.ts or shared.ts; card stays 99.90 / 99.74.
- **claude** (2026-12-01T00:21:42.000Z): To Human Review (slightly off, agent review pass; checks green). 99.90% / 99.74%. Off: the nav bar back chevron and title sit 1 px off and the dark tab bar's Recent icon colour and top line differ (navigation-bar.ts, tab-bar.ts).
