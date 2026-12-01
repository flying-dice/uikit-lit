---
column: done
labels: [controls-text]
kit: "src/components/atoms/label.ts"
targets: "probe: label-styles, label-lines; states: projects-list, project-home"
swift-image: "boards/uikit-parity/evidence/058-uilabel-text-style-colour-lines/swift.png"
web-image: "boards/uikit-parity/evidence/058-uilabel-text-style-colour-lines/web.png"
similarity: 99.98
strict: 0.36
drift: 0.42
similarity-dark: 99.98
strict-dark: 0.36
drift-dark: 0.42
agent-review: pass
story: "stories/components/Labels.stories.ts → Label"
commit: "ba85b81"
updatedAt: 2026-12-01T09:09:27.000Z
---
# UILabel text style, colour, lines

UILabel text style, colour, lines. `attributedText` (runs, paragraph styles, attachments; links drawn but not interactive)


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/058-uilabel-text-style-colour-lines/swift.png) | ![Web](evidence/058-uilabel-text-style-colour-lines/web.png) | ![Diff](evidence/058-uilabel-text-style-colour-lines/diff.png) |
| ![UIKit dark](evidence/058-uilabel-text-style-colour-lines/swift-dark.png) | ![Web dark](evidence/058-uilabel-text-style-colour-lines/web-dark.png) | ![Diff dark](evidence/058-uilabel-text-style-colour-lines/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: probe fixture label-styles. Kit class: src/components/atoms/label.ts:17.
- **claude** (2026-11-30T11:00:00.000Z): Open gap (from the retired DOGFOODING log): Label frame heights (every static text): UIKit's label frames are UIFont.lineHeight rounded up to device pixels (20.33 at 17 pt, 40.67 for a large title). The web's text boxes measure 20 and 40: Chrome rounds glyph boxes to whole points, while the kit's line box is the unrounded lineHeight (20.29). Within the 1 pt bar. Rounding the kit's label boxes up would shift every stacked layout by up to 0.33 pt, so it waits for the harness. Related: fc0d6ea measures Auto Layout intrinsic heights fractionally, but label box rounding is unchanged.
- **claude** (2026-11-30T18:10:00.000Z): Fix: ui-label's `.text` used `text-wrap: pretty`, and WebKit's pretty wrapping re-balances lines so wrapping labels broke a word or two earlier than UIKit's (label-lines scored 95.60%); changed it to `text-wrap: wrap` in src/components/atoms/label.ts (greedy, as UILabel's line breaking is). Measured: label-lines 95.60% to 99.72% light and dark on the probe's own sizes. Evidence: one pair stacking label-styles (1134x831) over label-lines (1134x816 band), UIKit cropped to the same rect (the web shot is clipped at the 393 pt screen edge, UIKit's isn't, the cropped part is empty); score 99.98% light, 99.98% dark. Looked at UIKit, Web, Diff in light and dark: text styles, weights, colours and wraps match; remaining diff is sub-point fringes (caption2, one 0.3 pt vertical offset on a wrapped line, an 'o' in a footnote line), plus the known 1 pt label-frame-height rounding gap (UIKit's fixture is 3 px taller, cropped away). Added story stories/components/Labels.stories.ts (Label) with live example and usage code. Other fixtures: captured all 56 phone fixtures before and after the change and compared with probe-out: only label-lines changed (improved); segmented/segmented-fit differed on one run but that was another worker's concurrent segmented-control.ts edit (identical to before on re-capture). typecheck, projects:test, projects:check-css all pass. Not run: pad idiom fixtures, app states (projects-list, project-home), Storybook render check. Uncommitted in main checkout.
- **claude** (2026-11-30T17:41:59.000Z): Moved to Done at Jonathan's instruction ("everything in HR looks good to me").
- **claude** (2026-12-01T18:09:09.000Z): NSLineBreakMode.byTruncatingMiddle (branch `skills-adoption`): VOS Skills cuts long file names in the middle so the end (the extension) stays, as UIKit does for file names (decision 009 of its design); UILabel rendered every truncation at the end, and UIListContentConfiguration.TextProperties had no lineBreakMode. Added `middleTruncated()` / `middleTruncationCSS` in components/shared.ts: the text's halves side by side, both shrinking with the line, the first ending in an ellipsis and the second clipped at its start (an RTL box around an isolated LTR span); text that fits shows whole. UILabel uses it for one line with lineBreakMode byTruncatingMiddle, and UIListContentView for textProperties.lineBreakMode (new field, null = byTruncatingTail as before). Checked by eye in WebKit and Chromium on a 90-character path in a 393 pt row. Not measured against UIKit: UIKit balances the cut by glyph widths (EST).
