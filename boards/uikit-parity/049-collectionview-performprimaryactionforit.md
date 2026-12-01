---
column: done
labels: [collections]
kit: "src/components/organisms/collection-view.ts"
targets: "probe: none; states: backlog, board"
story: "stories/components/Lists.stories.ts → SelectionAndPrimaryAction"
swift-image: "boards/uikit-parity/evidence/049-collectionview-performprimaryactionforit/swift.png"
web-image: "boards/uikit-parity/evidence/049-collectionview-performprimaryactionforit/web.png"
similarity: 99.94
strict: 0.26
drift: 0.32
similarity-dark: 99.94
strict-dark: 0.27
drift-dark: 0.33
agent-review: pass
commit: "ba85b81"
updatedAt: 2026-12-01T09:09:27.000Z
---
# collectionView(_:performPrimaryActionForItemAt:)

collectionView(_:performPrimaryActionForItemAt:). Fires on tap outside editing, also with `allowsSelection = false`


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/049-collectionview-performprimaryactionforit/swift.png) | ![Web](evidence/049-collectionview-performprimaryactionforit/web.png) | ![Diff](evidence/049-collectionview-performprimaryactionforit/diff.png) |
| ![UIKit dark](evidence/049-collectionview-performprimaryactionforit/swift-dark.png) | ![Web dark](evidence/049-collectionview-performprimaryactionforit/web-dark.png) | ![Diff dark](evidence/049-collectionview-performprimaryactionforit/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: app state backlog. Kit class: src/components/organisms/collection-view.ts:118.
- **claude** (2026-11-30T12:30:00.000Z): Moved tight → close: the PNG diff is now the only parity check, and this card's light similarity is 98.45% (Close ≥ 95, Tight ≥ 99).
- **claude** (2026-11-30T20:30:56.000Z): Evidence is a crop of the Backlog list region of app state backlog, iPhone: 97.92% / 97.89%, strict 6.7%. Same causes as 043 (2 px vertical text/separator offset in the Chrome capture, heavier separators in collection-view-list-cell.ts, disclosure chevron weight). Not fixable in collection-view.ts. Checks: typecheck pass; projects:test and check-css not run (no kit change).
- **claude** (2026-11-30T21:05:01.000Z): Re-captured aligned (see 033) with device-pixel auto-layout rounding. Light 99.94 / dark 99.94 (was 97.92 / 97.89), strict 0.259% / 0.268% (crop y 456-1800 px of backlog). Separators and rows now coincide (all hairlines at UIKit's rows and x=180); remaining is glyph/symbol AA. Images opened. Checks: typecheck, projects:test (75 pass), projects:check-css pass; full WebKit fixture regression: no fixture up more than 0.05 pts except pad alert-three-actions light +0.058 (alert animation timing, its dark counterpart improved by the same amount; not a list fixture).
- **claude** (2026-11-30T21:17:15.000Z): Agent review pass; moved to Human Review at Jonathan's request. Re-scored from the board's WebKit crops; diffs show only 1 px glyph fringes (039 also the native caret UIKit shows in the focused field, which headless WebKit does not draw). Full 248-pair WebKit fixture comparison against the pre-wave baseline: no fixture rose more than 0.05 pts, including after the auto-layout rounding change.
- **claude** (2026-11-30T21:19:18.000Z): Moved to Done: Jonathan reviewed the UIKit | Web | Diff sheets (light and dark) in chat and confirmed it was fine. approved-by left empty.
