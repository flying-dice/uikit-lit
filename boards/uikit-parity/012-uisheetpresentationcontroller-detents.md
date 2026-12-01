---
column: done
labels: [containers]
kit: "src/components/templates/presentation-controller.ts"
story: "stories/components/Presentation.stories.ts → SheetDetents"
targets: "probe: sheet-medium, sheet-large, sheet-form; states: issue-editor-new, project-editor-new, labels-picker, move-page"
swift-image: "boards/uikit-parity/evidence/012-uisheetpresentationcontroller-detents/swift.png"
web-image: "boards/uikit-parity/evidence/012-uisheetpresentationcontroller-detents/web.png"
similarity: 100
strict: 0
drift: 0
similarity-dark: 100
strict-dark: 0
drift-dark: 0.01
agent-review: pass
commit: "ba85b81"
updatedAt: 2026-12-01T09:09:27.000Z
---
# UISheetPresentationController detents

UISheetPresentationController detents, grabber, selected detent. `prefersScrollingExpandsWhenScrolledToEdge` to verify


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/012-uisheetpresentationcontroller-detents/swift.png) | ![Web](evidence/012-uisheetpresentationcontroller-detents/web.png) | ![Diff](evidence/012-uisheetpresentationcontroller-detents/diff.png) |
| ![UIKit dark](evidence/012-uisheetpresentationcontroller-detents/swift-dark.png) | ![Web dark](evidence/012-uisheetpresentationcontroller-detents/web-dark.png) | ![Diff dark](evidence/012-uisheetpresentationcontroller-detents/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: probe fixture sheet-medium. Kit class: src/components/templates/presentation-controller.ts:24.
- **claude** (2026-11-30T11:00:00.000Z): Open gap (from the retired DOGFOODING log): Sheet dimming in dark appearance: behind a form sheet UIKit dims about 0.48 black in dark (a white title drops to 133) and about 0.24 in light (13-inch iPad). The kit has one estimated value per idiom for both appearances (`sheetDimmingAlpha`: 0.2 iPad, 0.12 iPhone, marked EST). Needs probe measurements in light and dark (probe/ and the token generator were not touched).
- **claude** (2026-11-30T12:30:00.000Z): Moved close → tight: the PNG diff is now the only parity check, and this card's light similarity is 99.83% (Close ≥ 95, Tight ≥ 99).
- **claude** (2026-11-30T13:10:00.000Z): Back to In Progress. It entered Review on a full-screen PNG score (99.5% of a 1206×2622 screen still allows about 16,000 wrong pixels), and the diff shows real defects: diff: a full-width band across the sheet at y1230-1263 (5,525 px). Evidence must be scoped to the component before it is scored again.
- **claude** (2026-11-30T10:40:03.000Z): Evidence re-scoped: phone probe fixture sheet-medium (light), both sides cropped to the sheet rect 0,1200,1206,1422 px (3x); similarity 99.68%; visible differences: sheet top edge sits about 1 px lower in the kit, so the corner arcs and grabber are offset; the white body is identical, so the score is dominated by empty white and is a weak signal.
- **claude** (2026-11-30T14:14:19.000Z): Evidence re-scoped to the sheet's top: phone probe sheet-medium, both sides cropped 0,1100,1206,260 px (3x): backdrop above, top edge, corner arcs, grabber, start of content, same rect on both. Similarity before (same crop): light 97.86%, dark 97.86%; after: light 100.00%, dark 100.00%; diffs looked at, no visible defect. Causes: (1) the harness snapshot was taken mid-spring (card 2.4 pt short of its detent, so the whole sheet sat 5 px low), fixed by waiting for the card's animations to finish in harness/web/render.ts (sheet case); (2) the grabber in dark was tertiaryLabel 0.3 alpha (90,90,94) where UIKit draws 98,98,103, fixed with rgba(235,235,245,0.34) in src/components/organisms/sheet.ts (grabber template). Worst pixel rise: harness fixtures 0.00 (all 248 light/dark phone+pad, sheet-* fall 0.38-0.45 to 0); app states iPhone and iPad light 0.01 (iPad issue-editor-due-date flips 0.68/0.86 between identical runs, so noise). typecheck, projects:test (75) and projects:check-css pass. Story SheetDetents added in Presentation.stories.ts (meta now has tags autodocs), docs page checked in Storybook. Worktree: /Users/jonathanturnock/Projects/uikit-lit/.claude/worktrees/agent-a77de9b6950f7e92d. Note: running score.mjs rescored every card with evidence and bumped their updatedAt (similarity values unchanged).
- **claude** (2026-11-30T14:15:19.000Z): To Review. I looked at the light and dark pairs on the new crop (backdrop, top edge, corners, grabber): both diffs are blank, 100.00% / 100.00%. The fix is uncommitted in `.claude/worktrees/agent-a77de9b6950f7e92d` (the harness waits for the sheet's spring to settle; dark grabber colour in `src/components/organisms/sheet.ts`), and this card's web evidence was rendered from that worktree, so it holds only once that code is on main. Left before Done: the mechanical script run on the merged code, the agent review and human sign-off.
- **claude** (2026-11-30T16:04:44.408Z): Agent review passed; to Human Review. Ported the worktree fix (agent-a77de9b6950f7e92d) into the main checkout: harness/web/render.ts waits for the sheet's spring to settle, src/components/organisms/sheet.ts draws the dark grabber as rgba(235,235,245,0.34), and the SheetDetents story in stories/components/Presentation.stories.ts. Re-captured sheet-medium from main in WebKit and re-cropped web.png and web-dark.png to the same 0,1100,1206,260 rect: 100.00% light, 100.00% dark. I looked at UIKit, Web and Diff in both appearances: backdrop, top edge, corner arcs and grabber match, diffs are blank. typecheck, projects:test (75 pass) and projects:check-css pass. Not run: full-harness regression comparison, Storybook render. The dimming-alpha gap noted above is still open and is not covered by this crop. Uncommitted, main checkout.
- **claude** (2026-11-30T17:41:59.000Z): Moved to Done at Jonathan's instruction ("everything in HR looks good to me").
