---
column: human-review
labels: [containers]
kit: "src/components/templates/tab-bar-controller.ts"
targets: "probe: tab-bar-controller; states: sidebar-project-home, sidebar-context-menu"
swift-image: "boards/uikit-parity/evidence/006-uitabgroup/swift.png"
web-image: "boards/uikit-parity/evidence/006-uitabgroup/web.png"
similarity: 99.73
strict: 0.38
drift: 1.01
similarity-dark: 99.51
strict-dark: 0.83
drift-dark: 3.86
agent-review: pass
commit: "ba85b81"
story: "stories/components/Navigation.stories.ts → TabsAndSidebar"
updatedAt: 2026-12-01T09:09:27.000Z
---
# UITabGroup

UITabGroup. `new UITabGroup({ …, children, viewControllerProvider })`; `childTabs` (Swift `children`, renamed for the DOM), `selectedChild`, `displayOrder` / `displayOrderIdentifiers`, `managingNavigationController` (settable; the stack is built level by level from the group's view controller and...


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/006-uitabgroup/swift.png) | ![Web](evidence/006-uitabgroup/web.png) | ![Diff](evidence/006-uitabgroup/diff.png) |
| ![UIKit dark](evidence/006-uitabgroup/swift-dark.png) | ![Web dark](evidence/006-uitabgroup/web-dark.png) | ![Diff dark](evidence/006-uitabgroup/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: probe fixture tab-bar-controller. Kit class: src/components/templates/tab-bar-controller.ts:134.
- **claude** (2026-11-30T12:30:00.000Z): Moved built → tight: the PNG diff is now the only parity check, and this card's light similarity is 99.86% (Close ≥ 95, Tight ≥ 99).
- **claude** (2026-11-30T13:10:00.000Z): Back to In Progress. It entered Review on a full-screen PNG score (99.5% of a 1206×2622 screen still allows about 16,000 wrong pixels), and the diff shows real defects: evidence is an iPhone screen (shared with 004) that shows no tab group or sidebar; diff: the tab bar top line and labels. Evidence must be scoped to the component before it is scored again.
- **claude** (2026-11-30T10:40:03.000Z): Evidence re-scoped: iPad app state sidebar-project-home (light-default), both sides cropped 0,60,660,1240 px (sidebar rect, status bar excluded); no fixture shows a tab group; similarity 97.94%; visible differences: different sidebar toggle glyph; every row's text and symbol outlines are offset about 1-2 px vertically; selected-row symbol/label colour differs (UIKit tints Mobile App blue, kit leaves it black); Projects chevron, sidebar edge and background tone differ.
- **claude** (2026-11-30T21:50:46.000Z): Evidence: iPad app state sidebar-project-home, WebKit capture (VH=1599 ALIGN=1), crop 0,60,660,1240 px. 99.50% light, 99.23% dark (was 97.94), strict 1.01%/1.50%. Fixed by the 004 work: panel colours, corners, selected-row tint. Remaining, outside tab-bar-controller.ts: the iphone symbol (UIKit fills the body, the kit draws an outline: symbol catalog), the outline chevron 5 px left (cell-accessory), 2-line row titles 1 px low (list-content-view metrics), background material blotches in UIKit (backdrop). No fixture shows a tab group; story added.
- **claude** (2026-11-30T22:16:34.000Z): Round 2. Outline chevron: cell-accessory/list cell now pulls the outline disclosure 2.75 pt closer to the panel edge (UIKit centre 31 pt from the edge). Result 99.50/99.23 to 99.70/99.43 (varies 99.30-99.43 dark between captures: list-content-view's pixel-snap runs after layout, timing dependent; not mine). Two-line row titles 1 px low: tried text-to-secondary padding 3.5 and 2.5 pt, both worse (98.84, 98.95), reverted; the title/secondary gap is already right, the offset is the block origin rounding. Filled iphone symbol: UIKit draws the body with a translucent fill and a heavier stroke (layered hierarchical rendering); the committed open stand-in is single-layer, outline only, so it cannot match; local apple-assets are not to be used for this. Reported, not fixed.
- **claude** (2026-11-30T22:52:00.000Z): Round 3 (uncommitted). Dark swing found and fixed in list-content-view.ts: the pixel-snap pass measured rects while the app's launch zoom transform was still running (it scales rects, and the pass is not re-run after), so the snap offset varied 0.25 pt per load; it also tipped on float noise at exact half-pixel ties (11.75 pt at 2x) and the 1/64 layout quantisation. Now it measures in layout units (rect divided by cell rect/computed height), rounds ties up with 1e-3 tolerance, rounds the offset to 1/64, and re-runs after two frames and fonts.ready. Three consecutive WebKit captures are now pixel-identical (before: light 99.42/99.70/99.50, dark 99.23/91.52/99.22). Also: selected sidebar title and the sidebar header use body line metrics (were 1 px low), selected row's secondary text keeps secondaryLabel in dark (was white). Result iPad sidebar-project-home crop 0,60,660,1240 px: 99.50/99.23 to 99.73/99.51, strict 1.01/1.50 to 0.38/0.83%. Remaining, not fixable here: the iphone and ipad symbols are filled/layered in UIKit and the open stand-in is single-layer (red blocks in the diff; reported only), and the Projects header chevron (collection-view.ts .chev, now margin-inline-end -2.75 px as the cell outline chevron; not re-measured after the edit).
- **claude** (2026-12-01T01:38:00.000Z): Worker (symbols, uncommitted: scripts/sf-symbols/extract.ts + open-map.ts, generated/symbols.ts, symbols.ts, image.ts, cell-accessory.ts). Evidence is a WebKit aligned capture (VH=1599 ALIGN=1) from a copy of the tree WITHOUT apple-assets symbols (fonts kept), i.e. the open stand-in glyphs; same crop and swift.png as before; the similarity fields now hold these stand-in numbers. Regression: 268 probe pairs open-mode before/after, zero capture errors, no pair rises more than 0.03 points (button-close 0.39 to 0.02 phone, 0.68 to 0.21 pad; tables -0.01). Cause: the iphone/ipad stand-ins were single outlines, UIKit's are hierarchical (body filled at 25% of the tint: interior 191,222,255 on white for tint 0,122,255, 179,210,245 on the grey row). Fix: open-map `bodyFill: 0.25` stores the opacity in the glyph data and symbolMarkup() paints the glyph's outer sub-path under the outline. Also the thickened-outline double paint is gone (see 024). Result iPad sidebar-project-home crop 0,60,660,1240: 99.58/99.35 to 99.77/99.52, strict 0.677/1.112 to 0.480/0.919. Opened UIKit, Web and Diff in light and dark: the iPhone and iPad tiles now match fill and outline; remaining red is Settings (gear: SF has 8 rounded teeth, Framework7's gear_alt 6), the globe's fine lines, the house chimney, the + and the Projects chevron (placement), none fixable by weight. Not at 99.9 / strict 0.25.
- **claude** (2026-12-01T01:47:29.000Z): Main-mode re-score (real SF outlines loaded from apple-assets, aligned WebKit capture, same crop as the card's earlier evidence; the card's similarity fields now hold these). Open stand-in numbers from the previous entry are what ships. Main/real 99.73 / 99.51, strict 0.383 / 0.828; open stand-in 99.77 / 99.52, strict 0.480 / 0.919. Cause of an extra red column: the outlineDisclosure margin-inline-end -2.75px in collection-view-list-cell.ts applied to every list; now only `:host([sidebar])`, so the sidebar (this card) keeps it and editing lists no longer shift. Sidebar chevron unchanged. Full 248-pair main compare: no pair rises more than 0.03.
- **claude** (2026-12-01T01:48:17.000Z): To Human Review (slightly off, agent review pass; typecheck, npm test, projects:test, check-css green; 248-pair compare on main: no rise over 0.03). 99.73% / 99.51% on main (real outlines), strict 0.38% / 0.83%; 99.77 / 99.52 with the open stand-ins that ship. Off: UIKit's iphone/ipad symbols are layered (translucent body fill under an outline; a 25% body fill is now added), the gear glyph has 6 teeth against SF's 8, 2-line row titles 1 px low.
