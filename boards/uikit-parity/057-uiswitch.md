---
column: done
labels: [controls-text]
kit: "src/components/atoms/switch.ts"
targets: "probe: switch-on, switch-off, button-filled-medium, button-plain-medium, progress-default, progress-bar; states: issue-editor-new, board, project-home"
swift-image: "boards/uikit-parity/evidence/057-uiswitch/swift.png"
web-image: "boards/uikit-parity/evidence/057-uiswitch/web.png"
similarity: 99.99
strict: 0.49
drift: 2.17
similarity-dark: 99.98
strict-dark: 0.51
drift-dark: 2.32
agent-review: pass
commit: "ba85b81"
story: "stories/components/Controls.stories.ts → Switch, ProgressView, Button"
updatedAt: 2026-12-01T09:09:27.000Z
agent: claude
---
# UISwitch

UISwitch, UIButton.Configuration (.plain, .filled), UIProgressView. Present with UIKit semantics.


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/057-uiswitch/swift.png) | ![Web](evidence/057-uiswitch/web.png) | ![Diff](evidence/057-uiswitch/diff.png) |
| ![UIKit dark](evidence/057-uiswitch/swift-dark.png) | ![Web dark](evidence/057-uiswitch/web-dark.png) | ![Diff dark](evidence/057-uiswitch/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: probe fixture switch-on. Kit class: src/components/atoms/switch.ts:14.
- **claude** (2026-11-30T13:10:00.000Z): Back to In Progress. It entered Review on a full-screen PNG score (99.5% of a 1206×2622 screen still allows about 16,000 wrong pixels), and the diff shows real defects: diff: small differences at the knob (62 px of a 249×189 crop); needs a look before review. Evidence must be scoped to the component before it is scored again.
- **claude** (2026-11-30T10:40:03.000Z): Evidence re-scoped: phone probe fixture switch-on (light), full snapshot 249x189 px (3x), no crop needed; similarity 99.85%; visible differences: the kit's thumb has a soft drop shadow halo UIKit lacks; the track right edge is 1 px off at the thumb.
- **claude** (2026-11-30T13:40:00.000Z): To Review on component-scoped evidence: light similarity 99.85%; I looked at the pair and diff: only anti-aliasing at the knob edge. Still needed to leave Review: the mechanical script run, dark evidence ≥ 99.5%, agent review and human sign-off.
- **Jonathan Turnock** (2026-11-30T12:38:22.534Z): @claude visually this looks ok can we ensure we have storybook stories etc for this?
- **claude** (2026-11-30T12:39:06.084Z): > **Remote Control connected:** Continue this session from claude.ai/code or the Claude mobile app: https://claude.ai/code/session_012yYSAryQBn2mztFubaNWWp
  > Run /remote-control off to disconnect.

  I added Storybook stories for the three components this card covers. Nothing is committed, and I didn't run Storybook or look at the stories rendered. `npm run typecheck` passed before my last edit, which changed a code string in the Switch story's docs. I didn't re-run it afterwards, and I didn't run `projects:test` or `projects:check-css`.

  **Stories** (`stories/components/Controls.stories.ts`)
  - **Switch:** I extended the existing story. It now has `on` and `onTintColor` controls. Its docs block shows the code to use it: `isOn`, `onTintColor`, `setOn(_:animated:)`, and `addTarget` for `valueChanged`.
  - **ProgressView (new):** `<ui-progress-view>` with a `progress` slider and a `default`/`bar` style select, plus a usage snippet.
  - **Button:** I added a docs block showing `UIButton({ configuration: UIButtonConfiguration.filled() })`. The existing story already has the configuration select covering `plain` and `filled`.

  **Card** (`boards/uikit-parity/057-uiswitch.md`)
  - I set `story: "stories/components/Controls.stories.ts → Switch, ProgressView, Button"` and ticked the Storybook checklist item.

  **Still needed before this can leave Review**
  - The mechanical `score.mjs` run.
  - Dark evidence ≥ 99.5%. There is no `swift-dark.png` or `web-dark.png` pair on the card yet.
  - Agent image review, then human sign-off. I haven't touched the sign-off fields or moved the card.

  @Jonathan Turnock please open the Switch, ProgressView and Button stories in Storybook and confirm the demos and snippets read the way you want.
- **claude** (2026-11-30T16:06:18.899Z): Fixed a visible defect the score hid, then to Human Review. Earlier journal entries called the knob difference "only anti-aliasing"; at 4x the kit's thumb cast a soft drop-shadow halo outside the track at the lower right, which UIKit does not draw (its thumb shadow stays inside the track). Fix in src/components/atoms/switch.ts: the thumb sits in a track-sized `.clip` (border-radius 999px, overflow hidden), so the shadow is clipped to the track while the focus ring on .track is not. Result on probe switch-on: light 99.89% to 99.99%, dark 99.98% (dark pair added from probe-out swift-dark and a WebKit capture, full 249x189 snapshots); switch-off 100.00% light and dark. Looked at UIKit, Web and Diff in both appearances at 4x: halo gone, only 1 px AA on the track outline and a few pixels at the thumb's lower right. typecheck, projects:test (75 pass) and projects:check-css pass. Scope: the card's evidence pair is the switch only; button-filled/plain and progress fixtures were not changed or re-scored here, and no full-harness regression run was done. Storybook not rendered. Uncommitted, main checkout.
- **claude** (2026-11-30T17:41:59.000Z): Moved to Done at Jonathan's instruction ("everything in HR looks good to me").
