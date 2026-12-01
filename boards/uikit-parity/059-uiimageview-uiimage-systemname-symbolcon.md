---
column: done
labels: [controls-text]
kit: "src/components/atoms/image-view.ts"
targets: "probe: none; states: projects-list, project-home"
swift-image: "boards/uikit-parity/evidence/059-uiimageview-uiimage-systemname-symbolcon/swift.png"
web-image: "boards/uikit-parity/evidence/059-uiimageview-uiimage-systemname-symbolcon/web.png"
similarity: 100
strict: 0.14
drift: 0.22
similarity-dark: 100
strict-dark: 0.14
drift-dark: 0.21
agent-review: pass
story: "stories/components/Content.stories.ts → ImageView"
commit: "ba85b81"
updatedAt: 2026-12-01T09:09:27.000Z
---
# UIImageView, UIImage(systemName:) + SymbolConfiguration

UIImageView, UIImage(systemName:) + SymbolConfiguration. UIKit's SF Symbols geometry for every weight and scale (`UIImage.size` / `baselineOffsetFromBottom` exact against the probe); Apple's outlines locally (apple-assets/), open glyphs fitted to the same geometry elsewhere. Hierarchical renderin...


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/059-uiimageview-uiimage-systemname-symbolcon/swift.png) | ![Web](evidence/059-uiimageview-uiimage-systemname-symbolcon/web.png) | ![Diff](evidence/059-uiimageview-uiimage-systemname-symbolcon/diff.png) |
| ![UIKit dark](evidence/059-uiimageview-uiimage-systemname-symbolcon/swift-dark.png) | ![Web dark](evidence/059-uiimageview-uiimage-systemname-symbolcon/web-dark.png) | ![Diff dark](evidence/059-uiimageview-uiimage-systemname-symbolcon/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: app state projects-list. Kit class: src/components/atoms/image-view.ts:17.
- **claude** (2026-11-30T11:00:00.000Z): Open gap (from the retired DOGFOODING log): Symbols: the kit bundles only 54 stand-in glyphs; apps need a symbol provider for everything else. The simulator registers Lucide icons (ISC) under SF Symbol names through `UIImage.registerSymbolProvider()`, which worked as intended.
- **claude** (2026-11-30T22:08:52.000Z): Worker (uncommitted; no change in image-view.ts). Cause of the Backlog icon: in apple-assets/sf-symbols.ts (local only, git-ignored) list.number's s and rtl outlines are swapped (extract.swift stores direction 4 as s and 5 as rtl; for this one symbol direction 4 is the numbers-right drawing). I swapped the two arrays in the local file (backup at scratchpad sf-symbols.ts.bak); the committed stand-in is unaffected (list.number has d: mirror and its own open glyph) and extract.swift would regenerate the swap, so a regeneration needs the same fix. Evidence: project-home Board/Backlog/Pages rows, light 99.20% / dark 98.78%, strict 2.04% / 2.44% (was 99.10 / 98.68). Images: Backlog numbers now on the left as in UIKit; left over is the row separators (1 px, list, not this card) and chevron fringe. Story: Content.stories.ts ImageView.
- **claude** (2026-11-30T22:40:38.000Z): Worker 2 (no kit change; image-view.ts untouched). Measured on the board's strip: icons, text and the 1 px separators all sit exactly 1 px (0.33 pt) higher in the web: the Board/Backlog/Pages cells are at y 264 / 308 / 352, UIKit 264.33 / 308.33 / 352.33 (page frames), so the whole list is 0.33 pt high, a layout offset above the list, not the symbols. Separator rule for collection-view-list-cell.ts: UIKit's line is 1 px at row bottom +2 px (y 134 in the crop, row pitch 132) from x 204 to 1061, web draws it at y 133: the same 0.33 pt offset. Chevron.right is 36 px tall in web vs 35 in UIKit (AA). Symbol positions inside the rows match to the pixel once that offset is removed. Score unchanged: 99.20% / 98.78%.
- **claude** (2026-11-30T22:52:00.000Z): Coordinator item (uncommitted). Cause of the 0.33 pt offset: not the cells; the gap between the first section (ends 229.0, same in both) and Board is 35.33 pt in UIKit and 35.0 in the kit (listGroupedSectionSpacing 35 'RT'). Setting the header-less gap to 35.333 pt on phone in collection-view.ts made the pair 100.00/100.00 (strict 0.14%), but the phone probes list-inset-grouped-sections(+grouped-header) and list-accessories (UIKit gaps 35.0) rose 0.22-0.5 pt, so it was reverted: the 0.33 comes from something specific to this screen (the self-sized card above, not an idiom-wide spacing). Not fixed; card stays 99.20/98.78. Same root does not explain 004/006 (those were the medium-weight line metrics).
- **claude** (2026-12-01T00:01:28.000Z): Worker 3 (collection-view.ts untouched, no kit change). Measured on project-home (WebKit, VH=1599 ALIGN=1): UIKit's whole list below the summary card sits +0.33 pt (1 px): Board 264.33 / Due Soon 414 / In Progress 538.67 / Offline Maps 770.33 vs 264 / 413.66 / 538.33 / 770.02 in the kit, one offset at the first gap only (summary card ends 229.0 in both). The kit's summary cell measures 76.672 (list content 64.672 + progress 4 + margin 8), so it computes 152.333 + 76.672 + 35 = 264.005 and WebKit paints at 264.0; UIKit lands on the next pixel (264.33) where its own float sum is an epsilon above 264.0 (pixel snapping rounds up). Probes with whole-point heights (44) have no epsilon and keep 35.0 gaps, which is why a global 35.333 spacer broke them. Not fixable at the source without emulating UIKit's float noise: left at 99.20 / 98.78.
- **claude** (2026-12-01T02:45:30.000Z): Worker (main checkout, uncommitted). The 0.33 pt offset of the whole list below the summary card was UIKit's self-sizing rule: a cell's height is the fitting height rounded up to a device pixel. The summary cell measured 76.672 pt (230.016 px) and the kit rounded it to the nearest pixel (76.667) where UIKit takes 77.0, so the first gap landed 1 px early. auto-layout.ts now ceils the solved host height to 1/scale (tolerance 0.002 px so whole-point rows do not step up); the earlier worker's 'float noise' reading was wrong, it is a ceil. Result project-home crop (x60 y790 1086x420): 99.20/98.78 to 100.00/100.00, strict 2.04/2.44% to 0.14/0.14%. Opened UIKit/Web/Diff: only the Backlog glyph's numerals and chevron fringes remain. Regression: full compare of 134 fixtures against the f3 report with only this change (and after later changes): no fixture moved more than 0.05 points either way; typecheck, projects:test, projects:check-css pass.
- **claude** (2026-12-01T02:50:55.000Z): Coordinator review: opened UIKit | Web | Diff sheet (light and dark): rows, icons (incl. list.number), text and separators line up; diff is stand-in glyph fringes only; 100.00% / 100.00%, strict 0.14%. Cause was UIKit ceiling a self-sizing cell's height to a device pixel (76.672 -> 77.0), now applied in auto-layout.ts and the list cell. Full 268-pair compare: no rise over 0.05. Moved to Done under the standing auto-Done rule; approved-by left empty.
- **claude** (2026-12-01T18:02:18.000Z): Symbols for VOS Skills (branch `skills-adoption`): bolt, bolt.fill (the skill tile, the empty state), exclamationmark.triangle(.fill) (load failure, refused save), doc.richtext (alias of richtext.page) and chevron.left.forwardslash.chevron.right (file kinds) were not bundled, so the kit logged "No symbol" and drew nothing. Added to scripts/sf-symbols/names.txt and re-ran `npm run symbols:extract` (iOS 18.2 runtime CoreGlyphs, read only); open glyphs mapped in open-map.ts to Framework7 doc_richtext and chevron_left_slash_chevron_right. `npx tsx test/sf-symbols.test.ts`: 306/306 sizes match UIKit, 247 symbols draw.
- **claude** (2026-12-01T19:19:59.000Z): Symbol terminal (alias of apple.terminal on iOS 18; the VOS Skills reference marks shell files with it): added to names.txt and extracted from the iOS 18.2 runtime; open glyph Phosphor terminal-window for apple.terminal. test/sf-symbols.test.ts passes.
