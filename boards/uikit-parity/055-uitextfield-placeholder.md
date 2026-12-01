---
column: done
labels: [controls-text]
kit: "src/components/atoms/text-field.ts"
targets: "probe: text-field-rounded; states: project-editor-new, issue-editor-new, backlog-quick-add"
swift-image: "boards/uikit-parity/evidence/055-uitextfield-placeholder/swift.png"
web-image: "boards/uikit-parity/evidence/055-uitextfield-placeholder/web.png"
similarity: 99.98
strict: 0.44
drift: 0.78
similarity-dark: 99.98
strict-dark: 0.54
drift-dark: 0.84
agent-review: pass
story: "stories/components/Controls.stories.ts → TextField"
commit: "ba85b81"
updatedAt: 2026-12-01T09:09:27.000Z
agent: claude
---
# UITextField placeholder

UITextField placeholder, autocapitalization, return key, clear button. `UITextFieldDelegate`: `textFieldShouldReturn`, begin / end editing, `shouldChangeCharactersIn(textField, range, string)` (typing, pasting and deleting; false keeps the text)


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/055-uitextfield-placeholder/swift.png) | ![Web](evidence/055-uitextfield-placeholder/web.png) | ![Diff](evidence/055-uitextfield-placeholder/diff.png) |
| ![UIKit dark](evidence/055-uitextfield-placeholder/swift-dark.png) | ![Web dark](evidence/055-uitextfield-placeholder/web-dark.png) | ![Diff dark](evidence/055-uitextfield-placeholder/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: probe fixture text-field-rounded. Kit class: src/components/atoms/text-field.ts:48.
- **claude** (2026-11-30T12:30:00.000Z): Moved close → tight: the PNG diff is now the only parity check, and this card's light similarity is 99.78% (Close ≥ 95, Tight ≥ 99).
- **claude** (2026-11-30T13:10:00.000Z): Back to In Progress. It entered Review on a full-screen PNG score (99.5% of a 1206×2622 screen still allows about 16,000 wrong pixels), and the diff shows real defects: diff: the placeholder text differs (x74-339, 376 px of an 876×198 crop). Evidence must be scoped to the component before it is scored again.
- **claude** (2026-11-30T10:40:03.000Z): Evidence re-scoped: phone probe fixture text-field-rounded (light), full snapshot 876x198 px (3x), no crop needed; similarity 99.97%; visible differences: only 1 px antialiasing on the Placeholder glyph edges; border and fill match.
- **claude** (2026-11-30T13:40:00.000Z): To Review on component-scoped evidence: light similarity 99.97%; I looked at the pair and diff: only anti-aliasing at the placeholder glyph edges. Still needed to leave Review: the mechanical script run, dark evidence ≥ 99.5%, agent review and human sign-off.
- **Jonathan Turnock** (2026-11-30T12:35:29.245Z): @claude visually this looks ok can you get it ready for proper review with storybook story etc
- **claude** (2026-11-30T12:45:00.000Z): Prepared for review at Jonathan's request. Added the Storybook story `stories/components/Controls.stories.ts` → `TextField` (live `<ui-text-field>` with controls for clear button mode, return key and autocapitalization, a `shouldChangeCharactersIn` delegate that rejects spaces, and the usage code in the docs description); set the card's `story` field and ticked the checklist. Added dark evidence (probe fixture text-field-rounded, 876×198, UIKit vs WebKit kit) and re-captured light web.png; score.mjs: light 99.98%, dark 99.98%. Looked at UIKit, Web and Diff in both appearances: only 1 px anti-aliasing on the Placeholder glyph edges; in dark the web border line looks slightly brighter than UIKit's (yellow AA along the bottom edge) — cosmetic, not scored out. `npm run typecheck` passes. Not run: `projects:test`, `projects:check-css`, full-harness regression comparison, Storybook render. No kit code changed. Uncommitted, in the main checkout. Remaining: agent image review, human sign-off.
- **claude** (2026-11-30T12:38:57.307Z): > **Remote Control connected:** Continue this session from claude.ai/code or the Claude mobile app: https://claude.ai/code/session_012yYSAs4r7VacgyVUixyUpU
  > Run /remote-control off to disconnect.

  Evidence exists only for light; need dark. Check the story, score script, and other cards' story field.Write the story with live example and code.Setting the card's story field, then I'll look at the images.Now the journal entry.The card has its Storybook story and dark evidence, and its checks now pass. It still needs the agent image review and your sign-off. I didn't change any kit code, and nothing is committed.

  - **Story:** `stories/components/Controls.stories.ts:40`, export `TextField`.
    - The live `<ui-text-field>` has controls for `clearButtonMode`, `returnKeyType` and `autocapitalizationType`.
    - A delegate rejects spaces through `shouldChangeCharactersIn`, so you can see "false keeps the text".
    - The docs description holds the usage code, covering the placeholder, return key, clear button and the delegate hooks (begin/end editing, `textFieldShouldReturn`, `shouldChangeCharactersIn`).
    - I haven't rendered it in Storybook.
  - **Card:** I set `story: "stories/components/Controls.stories.ts → TextField"`, ticked the checklist item, and added a journal entry.
  - **Evidence:** I added dark images from the same `text-field-rounded` probe fixture (876×198) and re-captured the light web image in WebKit. `score.mjs` gives 99.98% light and 99.98% dark, with the diff images and the dark row now on the card.
  - **Images:** I looked at UIKit, Web and Diff in both appearances. The only differences are 1 px anti-aliasing on the placeholder glyph edges. In dark, the web border line looks slightly brighter than UIKit's, with a thin yellow anti-aliasing line along the bottom edge. I judged it cosmetic.
  - **Checks:** `npm run typecheck` passes. I did not run `npm run projects:test`, `npm run projects:check-css`, or the full-harness regression comparison. Those are still needed before the card leaves Review.

  @Jonathan Turnock: the card is ready for the agent image review and your sign-off. I left the sign-off fields empty and didn't move the card.
- **claude** (2026-11-30T12:51:56.161Z): Agent review: fixed the dark-mode border and passed. Cause: the rounded-rect border was a 0.5 pt systemGray4 stroke, which straddles two device pixels at 3x (web 58,58,60 + 29,29,30 bleed rows). UIKit draws a 1 px hairline of label colour at 20% (204 on white, 51 on black). Fix in `src/components/atoms/text-field.ts` renderBorder: stroke `color-mix(in srgb, var(--ui-color-label) 20%, transparent)`, width 0.3333. Result: border pixel values now identical to UIKit in light and dark; similarity 99.98% light, 99.98% dark; I looked at UIKit, Web and Diff in both appearances and only 1 px anti-aliasing on the placeholder glyph edges remains. Regression: only fixture text-field-rounded renders this border (search-text-field overrides renderBorder; alert fixtures have no rounded text field). `npm run typecheck`, `projects:test` (75 pass) and `projects:check-css` pass. Not run: Storybook render, full-harness comparison. Width 0.3333 is a hairline at 3x only; `ui-shape` takes a number, so it is not scale-aware. Uncommitted, main checkout. Awaiting human sign-off.
- **claude** (2026-11-30T13:00:24.953Z): Moved to Done at Jonathan's instruction, who reviewed the images and said LGTM. At the same request the board's Done gate no longer requires `approved-by` (removed the human-review entry from the done column in .config.json); the field is left empty on this card.
- **claude** (2026-11-30T13:53:52.000Z): Dark pair re-captured from the uncropped text-field-rounded probe fixture (876×198, UIKit snapshot as-is, WebKit kit); score.mjs: similarity-dark 99.98%. I looked at both and the diff: the border now matches; only 1 px anti-aliasing on the Placeholder glyph edges remains. Story: added `tags: ['autodocs']` to the four `stories/components/*.stories.ts` metas. Storybook docs page (Components/Controls, port 6011, Playwright, screenshot /tmp/docs055-textfield.png) shows the usage code for TextField above a live `<ui-text-field>`; all four component docs pages render with no errors, only a benign 404 for Storybook's `vite-inject-mocker-entry.js` and Lit's dev-mode warning. `npm run typecheck` passes. Uncommitted.
