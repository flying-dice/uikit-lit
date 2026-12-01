---
column: human-review
labels: [collections]
kit: "src/components/organisms/drag-and-drop.ts"
story: "stories/components/Lists.stories.ts → DragAndDrop"
targets: "probe: none; states: backlog, board-drag, pages"
swift-image: "boards/uikit-parity/evidence/048-uicollectionviewdragdelegate-dropdelegat/swift.png"
web-image: "boards/uikit-parity/evidence/048-uicollectionviewdragdelegate-dropdelegat/web.png"
similarity: 99.94
strict: 0.65
drift: 1.97
similarity-dark: 99.94
strict-dark: 0.53
drift-dark: 0.94
agent-review: pass
commit: "ba85b81"
updatedAt: 2026-12-01T09:09:27.000Z
---
# UICollectionViewDragDelegate / DropDelegate

UICollectionViewDragDelegate / DropDelegate, UIDragItem, localContext, drop proposals. `dragDelegate.itemsForBeginning`, `dropDelegate.dropSessionDidUpdate` / `performDrop` / `canHandle`, `UIDragItem.localObject`, `NSItemProvider`, `UICollectionViewDropProposal` (move / copy / forbidden; insert a...


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/048-uicollectionviewdragdelegate-dropdelegat/swift.png) | ![Web](evidence/048-uicollectionviewdragdelegate-dropdelegat/web.png) | ![Diff](evidence/048-uicollectionviewdragdelegate-dropdelegat/diff.png) |
| ![UIKit dark](evidence/048-uicollectionviewdragdelegate-dropdelegat/swift-dark.png) | ![Web dark](evidence/048-uicollectionviewdragdelegate-dropdelegat/web-dark.png) | ![Diff dark](evidence/048-uicollectionviewdragdelegate-dropdelegat/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: app state backlog. Kit class: src/components/organisms/drag-and-drop.ts:30.
- **claude** (2026-11-30T12:30:00.000Z): Moved tight → close: the PNG diff is now the only parity check, and this card's light similarity is 98.45% (Close ≥ 95, Tight ≥ 99).
- **claude** (2026-11-30T21:47:49.000Z): Evidence: WebKit aligned crop of board-drag (iPhone, y 440-1620 px), same crop as card 047: light 96.09% / dark 98.40%, strict 6.6% / 3.2%. Images opened: resting cards match exactly. The lifted card sits 32 px (10.7 pt) higher on the web. Cause measured, not a kit offset: in the web harness the preview is at pointer minus grab (pointer at the target, card centre 183.7 pt); in UIKit the held XCUITest drag ends with the card centre at 194 pt on iPhone, and on iPad the lifted card centre is ~277 pt against a target pointer of ~385 pt, so UIKit's end point differs by a different amount per device. That is gesture dynamics of the UIKit capture, not something drag-and-drop.ts can reproduce without a hack. Kit changes in drag-and-drop.ts: lift scale 1.03 -> 1.034 (UIKit card 1098 px wide vs 1062 resting), shadow 0 10px 18px .22 -> 0 3px 10px .30 (UIKit's is tighter and stronger at the sides); shadow profile down/left now within ~5 levels of UIKit. Not fixed: UIKit's faintly darker fill (light 249,249,251 vs 255; dark 22,22,24 vs 28,28,30): the cell draws its own opaque background, so it can't be tinted from the preview wrapper without darkening the text (collection-view-cell.ts is another worker's). Story DragAndDrop added (live two-list example plus code). Checks pass.
- **claude** (2026-11-30T21:48:10.000Z): Coordinator: parked. Resting cards match exactly; remaining mismatch is the lifted card's position (UIKit's lift centre is 194 pt for a pointer at 183.7 pt on iPhone, and about 277 pt for a pointer at about 385 pt on iPad, so it depends on UIKit's gesture/capture timing, not a kit offset) and UIKit's faintly darker lifted fill (needs collection-view-cell.ts). Lift scale and shadow already matched in drag-and-drop.ts.
- **claude** (2026-12-01T00:01:28.000Z): Worker 3, same change as card 047 (drag-and-drop.ts: touch held at most 32 pt below the preview's top, scale about the grab point, lifted fill via the cell's `lifted` attribute). The earlier verdict (UIKit's end point is gesture timing) was wrong: both devices give the same touch-to-top distance (33.7 / 33.85 pt), so it is a rule, not a timing effect. Same crop: light 99.36% / dark 99.29% (was 96.09 / 98.40), strict 1.74% / 1.65%. Left: the lifted card's text AA through the scale transform.
- **claude** (2026-12-01T02:45:30.000Z): Worker (same work as card 047, same crop and images). Lifted-preview fixes in drag-and-drop.ts and collection-view-cell.ts: content faded to 80% as UIKit's preview (the biggest error), fill/side-band colours from UIKit pixels, grab clamp 32 pt to 32.25 pt (preview was 1.25 px low). board-drag crop: 99.36/99.29 to 99.94/99.94, strict 1.74/1.65% to 0.65/0.53%. Opened the three images in both appearances: the lifted card, its shadow and the resting cards agree; left are 1 px fringes and the monospaced 'M'. Regression, checks as card 047. Story DragAndDrop unchanged.
- **claude** (2026-12-01T02:50:55.000Z): To Human Review (slightly off, agent review pass; typecheck, npm test, projects:test, check-css green; full 268-pair compare on main: no rise over 0.05). same pair as 047: 99.94% / 99.94%, strict 0.65% / 0.53%; same residuals.
