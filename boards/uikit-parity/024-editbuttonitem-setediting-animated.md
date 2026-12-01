---
column: human-review
labels: [bars-menus]
kit: "src/components/templates/view-controller.ts"
targets: "probe: none; states: pages-editing, backlog-editing, page-edit"
swift-image: "boards/uikit-parity/evidence/024-editbuttonitem-setediting-animated/swift.png"
web-image: "boards/uikit-parity/evidence/024-editbuttonitem-setediting-animated/web.png"
similarity: 99.88
strict: 0.32
drift: 0.5
similarity-dark: 99.69
strict-dark: 0.55
drift-dark: 10.09
agent-review: pass
story: "stories/components/Presentation.stories.ts → EditButtonItem"
commit: "ba85b81"
updatedAt: 2026-12-01T09:09:27.000Z
---
# editButtonItem + setEditing(_:animated:)

editButtonItem + setEditing(_:animated:). `editButtonItem` (Edit ⇄ Done), `isEditing`, `setEditing(_:animated:)` to override and propagate (e.g. `collectionView.isEditing`); `navigationItem` facade (`rightBarButtonItems`, `leftBarButtonItems`, `titleView`, …) and `toolbarItems` / `setToolbarItems`


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/024-editbuttonitem-setediting-animated/swift.png) | ![Web](evidence/024-editbuttonitem-setediting-animated/web.png) | ![Diff](evidence/024-editbuttonitem-setediting-animated/diff.png) |
| ![UIKit dark](evidence/024-editbuttonitem-setediting-animated/swift-dark.png) | ![Web dark](evidence/024-editbuttonitem-setediting-animated/web-dark.png) | ![Diff dark](evidence/024-editbuttonitem-setediting-animated/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: app state pages-editing. Kit class: src/components/templates/view-controller.ts:38.
- **claude** (2026-11-30T12:30:00.000Z): Moved tight → close: the PNG diff is now the only parity check, and this card's light similarity is 98.5% (Close ≥ 95, Tight ≥ 99).
- **claude** (2026-11-30T21:37:30.000Z): Re-measured with WebKit pages-editing shot cropped nav bar to tab bar: light 99.70% / dark 99.58%, strict 0.55% / 0.74%. Old 98.5% was Chromium AA and framing. Looked at the images: Edit/Done and + items, rows and minus controls agree; residuals are the reorder handle glyph (thicker/lower in web), the child-row separator inset, the dark Recent tab icon and the home indicator colour in dark (window), none in view-controller.ts. backlog-editing is 99.85 / 99.55 full-screen. Added story EditButtonItem. No kit change, so no regression run.
- **claude** (2026-11-30T22:08:52.000Z): Worker (text-view.ts, uncommitted). The leading/2 lift also applies to the editable textarea: page-edit text crop (WebKit, y 250, 900 px) is light 100.00% / dark 100.00%, strict 0.08%, from 98.98% / 4.60%. The card's own pair (pages-editing) uses no text view, so it is unchanged.
- **claude** (2026-11-30T22:16:34.000Z): Reorder handle: line.3.horizontal at 22 pt now draws at light weight (cell-accessory.ts). Bars were 4.3 px thick against UIKit's 3.1 px; now 3.3 px, span 33 px both. Remaining: kit bars sit about 1 px lower and the pitch differs by 0.5 px. pages-editing iPhone crop: 99.85/99.67 to 99.83/99.65 (AA phase shifts), strict 0.403/0.624 to 0.387/0.608%: score flat, thickness now right. Reorder fixtures 033/042 guarded in the full compare (no rise).
- **claude** (2026-11-30T22:40:38.000Z): Worker 2 (no kit change). Reorder handle numbers for cell-accessory.ts, measured by ink centroid on pages-editing (3x px): UIKit bars at y 907.24 / 921.55 / 935.88 (pitch 14.32 px = 4.77 pt), kit 907.44 / 922.03 / 936.62 (pitch 14.59 px = 4.86 pt): first bar 0.2 px low, last 0.74 px low; bar ink 4.2 px thick in UIKit vs 3.8 px in the kit (same colour 197, same x extent 1000-1056 px). So reduce the line.3.horizontal 22 pt light pitch by 0.09 pt and thicken by about 0.4 px. Score on the card's crop: 99.84% / 99.65%, strict 0.38% / 0.61%.
- **claude** (2026-11-30T22:52:00.000Z): Coordinator item (uncommitted), cell-accessory.ts. line.3.horizontal 22 pt light now carries transform translateY(-0.15px) scaleY(0.9825). Ink centroids (3x px, pages-editing, y 1057/1071/1086): UIKit 1057.24/1071.55/1085.88, kit before 1057.45/1072.03/1086.60, after 1057.26/1071.55/1085.93. Pitch 14.32 px both. Bar ink is still 214 vs UIKit's 243 (regular weight is 283 and its pitch 14.05, so neither weight matches; thickness is baked into the stand-in outline, not fixed). Score 99.84/99.65 to 99.85/99.66, strict 0.379/0.611 to 0.335/0.553%. 033/042 reorder fixtures: no rise in the compare.
- **claude** (2026-12-01T01:38:00.000Z): Worker (symbols, uncommitted: scripts/sf-symbols/extract.ts + open-map.ts, generated/symbols.ts, symbols.ts, image.ts, cell-accessory.ts). Evidence is a WebKit aligned capture (VH=1599 ALIGN=1) from a copy of the tree WITHOUT apple-assets symbols (fonts kept), i.e. the open stand-in glyphs; same crop and swift.png as before; the similarity fields now hold these stand-in numbers. Regression: 268 probe pairs open-mode before/after, zero capture errors, no pair rises more than 0.03 points (button-close 0.39 to 0.02 phone, 0.68 to 0.21 pad; tables -0.01). Cause: Framework7's line_horizontal_3 bars are 3.55 units thick but the fit used the set's minus (4.2), so the reorder handle came out 19% light (ink 133.8 vs UIKit 164.8, bars 3.4 px vs 4.2). Fix in the generator: `stem: 'measured'` (ridge of the distance field of the filled outline) for that glyph and `fit: 1.015`; the 22 pt light handle is now ink 165.4 vs 164.8 and the scaleY(0.9825)/translateY hack in cell-accessory.ts is gone (bars 14.0 px pitch vs UIKit 14.3, 0.1-0.8 px low). Second cause: an open glyph thickened to the real weight painted fill and widening stroke over each other, so translucent tints (tertiaryLabel chevrons, handle) showed a darker rim, a hollow ring in the diff; symbolMarkup() now clips the stroke to the outside (vector clip, sharp in canvas) so each pixel paints once: the disclosure chevrons are now identical in shape and tone (diff clean). Result crop y150-2620: 99.88/99.69 to 99.89/99.70, strict 0.463/0.698 to 0.434/0.670. Opened the images: handles, minus circles and doc glyphs agree. Remaining red is not symbol shape: outline chevrons sit 2.5 pt right of UIKit's (collection-view-list-cell.ts margin-inline-end -2.75px on [data-accessory=outlineDisclosure]), the tab bar icons sit about 4 px high (tab-bar.ts), the bottom row (home indicator) and a 1 px divider. Not at 99.9 / strict 0.25.
- **claude** (2026-12-01T01:47:29.000Z): Main-mode re-score (real SF outlines loaded from apple-assets, aligned WebKit capture, same crop as the card's earlier evidence; the card's similarity fields now hold these). Open stand-in numbers from the previous entry are what ships. Main/real 99.88 / 99.69, strict 0.321 / 0.554; open stand-in 99.89 / 99.70, strict 0.434 / 0.670. The outline chevrons (expand/collapse in the editing list) were 2.5 pt right of UIKit's because of the sidebar-only -2.75px rule (collection-view-list-cell.ts); scoped to the sidebar, strict fell from about 0.43 to 0.32 in main mode. Remaining, diagnosed not fixed: the UIKit tab bar at the scroll edge draws no separator and a transparent fill while the kit always draws its hairline (nobody sets tab-bar `atScrollEdge`), and the Projects tab icon sits 5 px lower than UIKit's with the same shape in real outlines (so a placement difference in tab-bar.ts, not a glyph).
- **claude** (2026-12-01T01:48:17.000Z): To Human Review (slightly off, agent review pass; typecheck, npm test, projects:test, check-css green; 248-pair compare on main: no rise over 0.03). 99.88% / 99.69% on main, strict 0.32% / 0.55%; 99.89 / 99.70 with the open stand-ins. Off: the Projects tab icon sits ~5 px lower than UIKit's, the tab bar draws a hairline and fill UIKit omits at the scroll edge, the home-indicator row differs, reorder-bar thickness is now matched.
