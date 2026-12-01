---
column: done
labels: [controls-text]
kit: "src/components/atoms/text-view.ts"
targets: "probe: none; states: issue-editor-new, page-edit, page-read, issue-detail"
swift-image: "boards/uikit-parity/evidence/054-uitextview-editable-selectable/swift.png"
web-image: "boards/uikit-parity/evidence/054-uitextview-editable-selectable/web.png"
similarity: 100
strict: 0.16
drift: 0.19
similarity-dark: 100
strict-dark: 0.16
drift-dark: 0.19
agent-review: pass
story: "stories/components/Content.stories.ts → TextView"
commit: "ba85b81"
updatedAt: 2026-12-01T09:09:27.000Z
---
# UITextView (editable / selectable

UITextView (editable / selectable, attributed text, links, non-scrolling in cells). `<ui-text-view>`: plain-text editing (self-sizing when `isScrollEnabled = false`), read-only `attributedText` with paragraph styles, fonts, colours, backgrounds, headings and links; delegate `textViewDidChange` / ...


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/054-uitextview-editable-selectable/swift.png) | ![Web](evidence/054-uitextview-editable-selectable/web.png) | ![Diff](evidence/054-uitextview-editable-selectable/diff.png) |
| ![UIKit dark](evidence/054-uitextview-editable-selectable/swift-dark.png) | ![Web dark](evidence/054-uitextview-editable-selectable/web-dark.png) | ![Diff dark](evidence/054-uitextview-editable-selectable/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: app state issue-editor-new. Kit class: src/components/atoms/text-view.ts:80.
- **claude** (2026-11-30T12:30:00.000Z): Moved tight → built: the PNG diff is now the only parity check, and this card's light similarity is 74.17% (Close ≥ 95, Tight ≥ 99).
- **claude** (2026-11-30T22:08:52.000Z): Worker (uncommitted; text-view.ts, shared.ts). Causes: (1) TextKit puts a line fragment's leading below the glyphs, CSS splits it half above, so text sat leading/2 low: lifted per paragraph by its own font's leading/2 (paragraphStrutCSS), and for plain text by the view font's; (2) a hanging list marker followed by a tab landed 1-2 px short: the marker now spans the hanging distance and the tab is dropped. Evidence: issue-detail description card, WebKit, light 100.00% / dark 100.00%, strict 0.16% / 0.16% (was 98.40%, 3.93%). Images looked at: body, heading and bullets with their hanging indent all coincide; the diff is empty. Not visually measurable: editing, links, delegate behaviour. Story: Content.stories.ts TextView.
- **claude** (2026-11-30T22:10:05.000Z): Coordinator review: opened UIKit | Web | Diff sheet (light and dark): paragraphs, heading and hanging bullets line up; diff is isolated single-glyph fringes; 100.00% / 100.00%, strict 0.16%. Moved to Done under the standing auto-Done rule; approved-by left empty.
- **claude** (2026-12-01T18:04:47.000Z): UITextView autocorrectionType and spellCheckingType (branch `skills-adoption`): the VOS Skills editor is code and identifiers, which UIKit edits with `.no` autocorrection and spell checking; UITextField had both traits, UITextView neither. Added both (attributes `autocorrection-type`, `spell-checking-type`) mapped to the textarea's `autocorrect` / `spellcheck`, as UITextField maps them. Defaults unchanged, no pixels move.
- **claude** (2026-12-01T18:22:48.000Z): Editable UITextView accessibilityLabel (branch `skills-adoption`): the VOS Skills editor names its text view "Text of SKILL.md", but the textarea had no name (an unnamed textbox in the accessibility tree). The label now reaches the textarea as aria-label.
- **claude** (2026-12-01T19:43:45.000Z): UITextField accessibilityLabel (branch `skills-adoption`): the text field's input was named only by its placeholder, so a field with a label beside it and an example placeholder (VOS Skills: "Name" beside "release-notes") was announced as "release-notes". The accessibilityLabel now reaches the input as aria-label, as for UITextView.
