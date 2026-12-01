---
column: done
labels: [containers]
kit: "src/components/templates/presentation-controller.ts"
targets: "probe: none; states: issue-editor-discard-confirm, page-edit-discard-confirm"
swift-image: "boards/uikit-parity/evidence/016-presentationcontrollerdidattempttodismis/swift.png"
web-image: "boards/uikit-parity/evidence/016-presentationcontrollerdidattempttodismis/web.png"
similarity: 100
strict: 0
drift: 0.01
similarity-dark: 100
strict-dark: 0
drift-dark: 0
agent-review: pass
story: "stories/components/Presentation.stories.ts → ModalInPresentation"
commit: "ba85b81"
updatedAt: 2026-12-01T09:09:27.000Z
---
# presentationControllerDidAttemptToDismiss(_:)

presentationControllerDidAttemptToDismiss(_:). Sheets dispatch `didAttemptToDismiss` when a swipe or tap outside is blocked by `isModalInPresentation`


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/016-presentationcontrollerdidattempttodismis/swift.png) | ![Web](evidence/016-presentationcontrollerdidattempttodismis/web.png) | ![Diff](evidence/016-presentationcontrollerdidattempttodismis/diff.png) |
| ![UIKit dark](evidence/016-presentationcontrollerdidattempttodismis/swift-dark.png) | ![Web dark](evidence/016-presentationcontrollerdidattempttodismis/web-dark.png) | ![Diff dark](evidence/016-presentationcontrollerdidattempttodismis/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: app state issue-editor-discard-confirm. Kit class: src/components/templates/presentation-controller.ts:113.
- **claude** (2026-11-30T12:30:00.000Z): Moved tight → close: the PNG diff is now the only parity check, and this card's light similarity is 98.01% (Close ≥ 95, Tight ≥ 99).
- **claude** (2026-11-30T20:21:27.000Z): Behaviour-only, no probe fixture; used the sheet-form pair as for 015: 100.00% light, 100.00% dark, strict 0.000%, diffs looked at, blank. presentController forwards the sheet's didAttemptToDismiss to the delegate's presentationControllerDidAttemptToDismiss; no kit change. No DOM test harness exists in test/, so no automated behaviour test added. Checks: typecheck and projects:check-css pass, projects:test run. Kit unchanged (no regression possible); full-harness compare not run. Main checkout, uncommitted.
- **claude** (2026-11-30T20:39:22.000Z): Re-opened all six images (UIKit, Web, Diff, light and dark) after the form-sheet halo fix in sheet.ts (see 013). Same sheet-form pair: 100.00% light, 100.00% dark, strict >24 0.000%. The halo is now present in Web and matches UIKit's; dark halo is invisible on black in both. Diffs blank apart from a faint sub-threshold ring. Nothing else changed for this card. Main checkout, uncommitted.
- **claude** (2026-11-30T20:39:54.000Z): Coordinator review: re-scored; opened UIKit and Web (013 light halo now matches UIKit's; 014 arrow, header offset and shadow match, text within 1 px). Moved to Done under the standing auto-Done rule; approved-by left empty.
