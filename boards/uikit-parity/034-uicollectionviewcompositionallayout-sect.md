---
column: done
labels: [collections]
kit: "src/components/organisms/collection-view.ts"
targets: "probe: list-inset-grouped-sections; states: board, project-editor-new, projects-list"
story: "stories/components/Lists.stories.ts → InsetGrouped"
swift-image: "boards/uikit-parity/evidence/034-uicollectionviewcompositionallayout-sect/swift.png"
web-image: "boards/uikit-parity/evidence/034-uicollectionviewcompositionallayout-sect/web.png"
similarity: 100
strict: 0.08
drift: 0.1
similarity-dark: 100
strict-dark: 0.08
drift-dark: 0.1
agent-review: pass
commit: "ba85b81"
updatedAt: 2026-12-01T09:09:27.000Z
---
# UICollectionViewCompositionalLayout(sectionProvider:)

UICollectionViewCompositionalLayout(sectionProvider:). `new UICollectionViewCompositionalLayout((index, environment) => section)`, re-evaluated on resize; list sections (`NSCollectionLayoutSection.list`) and grid / column / orthogonal sections mixed per section; `invalidateLayout()` runs the prov...


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/034-uicollectionviewcompositionallayout-sect/swift.png) | ![Web](evidence/034-uicollectionviewcompositionallayout-sect/web.png) | ![Diff](evidence/034-uicollectionviewcompositionallayout-sect/diff.png) |
| ![UIKit dark](evidence/034-uicollectionviewcompositionallayout-sect/swift-dark.png) | ![Web dark](evidence/034-uicollectionviewcompositionallayout-sect/web-dark.png) | ![Diff dark](evidence/034-uicollectionviewcompositionallayout-sect/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: probe fixture list-inset-grouped-sections. Kit class: src/components/organisms/collection-view.ts:52.
- **claude** (2026-11-30T12:30:00.000Z): Moved tight → built: the PNG diff is now the only parity check, and this card's light similarity is 90.42% (Close ≥ 95, Tight ≥ 99).
- **claude** (2026-11-30T20:30:56.000Z): Evidence re-captured from probe fixture list-inset-grouped-sections: light 100.00%, dark 100.00%, strict 0.08%. Images opened; header spacing between sections matches. Stale 90.4% pair replaced. No kit change needed. Checks: typecheck pass; projects:test and check-css not run (no kit change).
- **claude** (2026-11-30T20:31:34.000Z): Coordinator review: opened UIKit and Web pairs (light/dark) and the diff, identical apart from 1 px fringes; 100.00% / 100.00%. Moved to Done under the standing auto-Done rule; approved-by left empty.
