---
column: human-review
labels: [collections]
kit: "src/components/organisms/collection-view.ts"
targets: "probe: none; states: backlog-selection, backlog-editing"
story: "stories/components/Lists.stories.ts → SelectionAndPrimaryAction"
swift-image: "boards/uikit-parity/evidence/043-allowsmultipleselectionduringediting/swift.png"
web-image: "boards/uikit-parity/evidence/043-allowsmultipleselectionduringediting/web.png"
similarity: 99.85
strict: 0.51
drift: 0.78
similarity-dark: 99.95
strict-dark: 0.44
drift-dark: 0.82
agent-review: pass
commit: "ba85b81"
updatedAt: 2026-12-01T09:09:27.000Z
---
# allowsMultipleSelectionDuringEditing

allowsMultipleSelectionDuringEditing, multiselect batch actions. `allowsSelection`, `allowsSelectionDuringEditing`, `allowsMultipleSelectionDuringEditing` with UIKit's defaults; multiselect accessories; the batch-action toolbar is `setToolbarItems` + `setEditing`


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/043-allowsmultipleselectionduringediting/swift.png) | ![Web](evidence/043-allowsmultipleselectionduringediting/web.png) | ![Diff](evidence/043-allowsmultipleselectionduringediting/diff.png) |
| ![UIKit dark](evidence/043-allowsmultipleselectionduringediting/swift-dark.png) | ![Web dark](evidence/043-allowsmultipleselectionduringediting/web-dark.png) | ![Diff dark](evidence/043-allowsmultipleselectionduringediting/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: app state backlog-selection. Kit class: src/components/organisms/collection-view.ts:118.
- **claude** (2026-11-30T12:30:00.000Z): Moved tight → close: the PNG diff is now the only parity check, and this card's light similarity is 98.44% (Close ≥ 95, Tight ≥ 99).
- **claude** (2026-11-30T20:30:56.000Z): Evidence is now a crop of the Backlog list region (y 456–1800 px) of app state backlog-selection, iPhone, light and dark: 97.51% / 97.87%, strict 6.9%. Images opened. Not at target and not fixable in collection-view.ts: cell frames match UIKit exactly (152.33, 68.34 pt) but web text/separators sit ~2 px (0.67 pt) high in the Chrome capture (shifting web 2 px gives 99.06% on 049), hairline separators and the vertical reorder divider are heavier/darker (collection-view-list-cell.ts), and the reorder handle glyph is thinner. App-state capture uses Chrome, not WebKit. Checks: typecheck pass; projects:test and check-css not run (no kit change).
- **claude** (2026-11-30T21:05:01.000Z): Re-captured aligned (see 033) with device-pixel auto-layout rounding. Light 99.85 / dark 99.96 (was 97.51 / 97.87), strict 0.547% / 0.483% (crop y 456-1800 px of backlog-selection). Kit fixes in collection-view-list-cell.ts: separator under rows with the multiselect accessory starts 4 pt past the text (x=312 px, was 300); multiselect circle moved 1/3 pt left (x=63, as UIKit). Remaining: the 22 pt circle symbol rasterises 1 px low and 1 px taller than UIKit's (ink 481-546 vs 480-544), reorder handle and badge AA, priority glyph dots. Images opened. Checks: typecheck, projects:test (75 pass), projects:check-css pass; full WebKit fixture regression: no fixture up more than 0.05 pts except pad alert-three-actions light +0.058 (alert animation timing, its dark counterpart improved by the same amount; not a list fixture).
- **claude** (2026-11-30T21:37:52.000Z): Re-captured WebKit (ALIGN=1 VH=1599) backlog-selection, same crop: light 99.85 / dark 99.96, strict 0.547% / 0.483%. Images opened. Tried the circle at 21.67 pt to match UIKit's 65 px ink: row layout shifted, strict rose to 2.8%, reverted; the circle's thicker stroke and 1 px offset come from the stand-in symbol rasteriser, not a layout cause. No kit change. Checks: typecheck, projects:test, projects:check-css pass.
- **claude** (2026-11-30T21:38:21.000Z): Coordinator: held at 99.85 / 99.96 (strict 0.55%). The multiselect circle's stroke is heavier and 1 px low, which the worker traced to the open stand-in symbol rasteriser (real SF symbol is not committed); a 21.67 pt circle made layout worse. Revisit if the symbol stand-in improves.
- **claude** (2026-12-01T01:38:00.000Z): Worker (symbols, uncommitted: scripts/sf-symbols/extract.ts + open-map.ts, generated/symbols.ts, symbols.ts, image.ts, cell-accessory.ts). Evidence is a WebKit aligned capture (VH=1599 ALIGN=1) from a copy of the tree WITHOUT apple-assets symbols (fonts kept), i.e. the open stand-in glyphs; same crop and swift.png as before; the similarity fields now hold these stand-in numbers. Regression: 268 probe pairs open-mode before/after, zero capture errors, no pair rises more than 0.03 points (button-close 0.39 to 0.02 phone, 0.68 to 0.21 pad; tables -0.01). Fixes, each measured on the UIKit ink: (1) circle: UIKit's ring is 4.6 px (0.8 of the weight's stem) with ink 64x65 px centred 1.5 px above the rect's centre; open-map `circle: { weight: 0.83, fit: 0.985, shift: [0, -0.023] }` (generator pads asymmetrically) gives ink 64x65, 198.7 vs 199.1 weighted. (2) selected circle: UIKit draws the check white (255) not a cut-out showing the row; cell-accessory.ts puts a white disc under the knocked-out check. (3) bookmark.fill was 33x45 px against UIKit's 33x54: `stretch` (generator stretches the drawing to the real alignment rect's aspect). (4) exclamationmark.2/.3: the repeated marks were spaced 1.9 mark widths (pitch 13.6 px) against UIKit's 18.3; the generator now spaces them so the group has the rect's aspect. (5) ladybug.fill: Phosphor's beetle replaced by our own drawing (domed head, antennae, body with slit and six spots, six legs; open-map ownGlyphs, shaped from UIKit's ink, not Apple's outlines). Result backlog-selection crop y456-1800: 99.67/99.78 to 99.86/99.97, strict 0.807/0.741 to 0.428/0.372. Opened UIKit, Web, Diff light and dark: circles, check, bookmark, priority marks and ladybug match to 1 px fringes; remaining red is the row separators and the handle's AA. Strict 0.25 not reached (separators and text AA).
- **claude** (2026-12-01T01:47:29.000Z): Main-mode re-score (real SF outlines loaded from apple-assets, aligned WebKit capture, same crop as the card's earlier evidence; the card's similarity fields now hold these). Open stand-in numbers from the previous entry are what ships. Main/real 99.85 / 99.95, strict 0.506 / 0.442; open stand-in 99.86 / 99.97, strict 0.428 / 0.372. The stand-in fixes (circle, white check disc, bookmark, priority marks, ladybug) bring the open glyphs to the real outlines' level; the white check disc also applies in main mode.
- **claude** (2026-12-01T01:48:17.000Z): To Human Review (slightly off, agent review pass; typecheck, npm test, projects:test, check-css green; 248-pair compare on main: no rise over 0.03). 99.85% / 99.95% on main, strict 0.51% / 0.44%; 99.86 / 99.97 with the open stand-ins. Off: the multiselect circle and glyph fringes are 1 px different; circle ink now 64x65 px like UIKit's, selected check drawn on a white disc.
