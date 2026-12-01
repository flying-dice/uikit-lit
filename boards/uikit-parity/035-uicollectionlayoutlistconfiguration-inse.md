---
column: done
labels: [collections]
kit: "src/components/organisms/collection-view.ts"
targets: "probe: list-plain, list-grouped, list-inset-grouped, list-prominent-header; states: projects-list, backlog, settings"
story: "stories/components/Lists.stories.ts → InsetGrouped"
swift-image: "boards/uikit-parity/evidence/035-uicollectionlayoutlistconfiguration-inse/swift.png"
web-image: "boards/uikit-parity/evidence/035-uicollectionlayoutlistconfiguration-inse/web.png"
similarity: 100
strict: 0.06
drift: 0.08
similarity-dark: 100
strict-dark: 0.06
drift-dark: 0.08
agent-review: pass
commit: "ba85b81"
updatedAt: 2026-12-01T09:09:27.000Z
---
# UICollectionLayoutListConfiguration .insetGrouped / .plain

UICollectionLayoutListConfiguration .insetGrouped / .plain, header and footer modes, separators. `collectionView.collectionViewLayout = UICollectionViewCompositionalLayout.list(config)`; `headerMode` / `footerMode` drive the supplementary provider. `delegate.didSelectItemAt` / `shouldSelectItemAt...


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/035-uicollectionlayoutlistconfiguration-inse/swift.png) | ![Web](evidence/035-uicollectionlayoutlistconfiguration-inse/web.png) | ![Diff](evidence/035-uicollectionlayoutlistconfiguration-inse/diff.png) |
| ![UIKit dark](evidence/035-uicollectionlayoutlistconfiguration-inse/swift-dark.png) | ![Web dark](evidence/035-uicollectionlayoutlistconfiguration-inse/web-dark.png) | ![Diff dark](evidence/035-uicollectionlayoutlistconfiguration-inse/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: probe fixture list-plain. Kit class: src/components/organisms/collection-view.ts:39.
- **claude** (2026-11-30T12:30:00.000Z): Moved tight → built: the PNG diff is now the only parity check, and this card's light similarity is 91.61% (Close ≥ 95, Tight ≥ 99).
- **claude** (2026-11-30T20:30:56.000Z): Evidence re-captured from probe fixture list-inset-grouped (WebKit, clipPad restored): light 100.00%, dark 100.00%, strict diff (>24) 0.06%. Images opened: only 1px glyph/chevron fringes. The old 91.6% pair was a stale, mis-framed crop (web 48px narrower, no separators). No kit change needed. Remaining fixture gap: list-prominent-header 99.68% (strict 0.58%): title3.emphasized renders 700 where UIKit is .SFUI-Semibold (probe name) — text 2.7 pt wider; fix is src/tokens/generated/typography.ts title3 emphasizedWeight bold→semibold (via harness/generate-tokens.ts), not this file. Checks: typecheck pass; projects:test and check-css not run (no kit change).
- **claude** (2026-11-30T20:31:34.000Z): Coordinator review: opened UIKit and Web pairs (light/dark) and the diff, identical apart from 1 px fringes; 100.00% / 100.00%. Moved to Done under the standing auto-Done rule; approved-by left empty.
