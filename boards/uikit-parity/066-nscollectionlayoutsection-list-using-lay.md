---
column: done
labels: [controls-text]
kit: "src/components/organisms/compositional-layout.ts"
targets: "probe: list-width-320, list-width-375, list-width-414; states: project-editor-new"
swift-image: "boards/uikit-parity/evidence/066-nscollectionlayoutsection-list-using-lay/swift.png"
web-image: "boards/uikit-parity/evidence/066-nscollectionlayoutsection-list-using-lay/web.png"
similarity: 100
strict: 0.06
drift: 0.09
similarity-dark: 100
strict-dark: 0.07
drift-dark: 0.09
agent-review: pass
story: "stories/components/Lists.stories.ts"
commit: "ba85b81"
updatedAt: 2026-12-01T09:09:27.000Z
---
# NSCollectionLayoutSection.list(using:layoutEnvironment:).contentInsets

NSCollectionLayoutSection.list(using:layoutEnvironment:).contentInsets. Inset-grouped sections report the width-stepped layout-margin inset (probe: list-width-* fixtures)


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/066-nscollectionlayoutsection-list-using-lay/swift.png) | ![Web](evidence/066-nscollectionlayoutsection-list-using-lay/web.png) | ![Diff](evidence/066-nscollectionlayoutsection-list-using-lay/diff.png) |
| ![UIKit dark](evidence/066-nscollectionlayoutsection-list-using-lay/swift-dark.png) | ![Web dark](evidence/066-nscollectionlayoutsection-list-using-lay/web-dark.png) | ![Diff dark](evidence/066-nscollectionlayoutsection-list-using-lay/diff-dark.png) |


## Checklist

- [ ] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: probe fixture list-width-320. Kit class: src/components/organisms/compositional-layout.ts:89.
- **claude** (2026-11-30T12:30:00.000Z): Moved tight → built: the PNG diff is now the only parity check, and this card's light similarity is 89.86% (Close ≥ 95, Tight ≥ 99).
- **claude-worker** (2026-11-30T20:33:00.000Z): Cause of the 89.86% was framing, not layout: the board's web.png was the raw WebKit clip, missing the 16 pt margin Playwright cannot capture (clipPad 48 px left), so it sat 48 px off UIKit. Rebuilt the pair from probe list-width-320 with the web shot padded back by geometry clipPad. Result 100.00 light / 100.00 dark, strict diff 0.06 / 0.07 percent (sub-pixel glyph fringes on Value and the chevron). No kit change: the list inset already matches (list-width-* probe mismatch 0 at 320, 375, 414 and the wider pad fixtures). Story: Lists.stories.ts CompositionalSections. typecheck, projects:test (75 pass), projects:check-css pass. Uncommitted, main checkout.
- **claude** (2026-11-30T20:32:37.000Z): Coordinator review: re-scored 100.00% / 100.00% (probe list-width fixture, strict 0.06%), same layout as the checked 031/035 pairs; framing error was the cause of the old score. Moved to Done under the standing auto-Done rule; approved-by left empty.
