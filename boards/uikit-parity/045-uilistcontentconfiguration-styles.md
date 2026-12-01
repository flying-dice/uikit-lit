---
column: done
agent-review: pass
labels: [collections]
kit: "src/components/molecules/list-content-configuration.ts"
targets: "probe: list-subtitle-lines, list-inset-grouped; states: settings, backlog, projects-list"
swift-image: "boards/uikit-parity/evidence/045-uilistcontentconfiguration-styles/swift.png"
web-image: "boards/uikit-parity/evidence/045-uilistcontentconfiguration-styles/web.png"
similarity: 100
strict: 0.04
drift: 0.06
similarity-dark: 100
strict-dark: 0.04
drift-dark: 0.06
story: "stories/components/Lists.stories.ts → ListContentConfiguration"
commit: "ba85b81"
updatedAt: 2026-12-01T09:09:27.000Z
---
# UIListContentConfiguration styles

UIListContentConfiguration styles, image properties, textProperties overrides. `cell.defaultContentConfiguration()` / `cell.contentConfiguration`: text, secondary text and image properties (font, colour, lines, transform; tint, corner radius, maximum and reserved size, `preferredSymbolConfigurati...


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/045-uilistcontentconfiguration-styles/swift.png) | ![Web](evidence/045-uilistcontentconfiguration-styles/web.png) | ![Diff](evidence/045-uilistcontentconfiguration-styles/diff.png) |
| ![UIKit dark](evidence/045-uilistcontentconfiguration-styles/swift-dark.png) | ![Web dark](evidence/045-uilistcontentconfiguration-styles/web-dark.png) | ![Diff dark](evidence/045-uilistcontentconfiguration-styles/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: probe fixture list-subtitle-lines. Kit class: src/components/molecules/list-content-configuration.ts:45.
- **claude** (2026-11-30T11:00:00.000Z): Open gap (from the retired DOGFOODING log): Subtitle cell with a large leading image (the Settings account row): there is no way to size a symbol image beyond the default. Note: DOGFOODING rows 4 (`image-maximum-size`, `image-reserved-width`) and 127 (`preferredSymbolConfiguration` replaces the cell default) added related controls later; whether they cover this row was not verified, so it stays open.
- **claude** (2026-11-30T12:30:00.000Z): Moved tight → built: the PNG diff is now the only parity check, and this card's light similarity is 88.36% (Close ≥ 95, Tight ≥ 99).
- **claude** (2026-11-30T19:00:00.000Z): 88.36 -> 100.00 light / 100.00 dark on a 2-fixture pair (list-subtitle-lines over list-inset-grouped, WebKit; UIKit cropped to the screen columns the web clip covers, the old 88% was mostly the clip lacking UIKit's off-screen 20 pt margin). Strict diff (max channel > 24 levels): 0.037% light, 0.041% dark. Fixes, each at its cause: (1) wrapping: CSS `text-wrap: pretty` re-balanced the 2-line title where UILabel is greedy but never leaves one word alone on the last line; removed it in list-content-view.ts and keep the last two words together (nowrap span, textContent unchanged); also fixes "for / saved trails" in list-inset-grouped-sections. (2) collection-view.ts (shared): a headerless first section drew a top separator above its first row; UIKit draws none at the top of the list, but does under a header (list-plain). (3) Checkmark accessory (cell-accessory.ts): UIKit's 19 x 17.33 image sits at 328.5 in a 350 pt cell (accessory frame), 2.5 pt in from the edge, i.e. centred in a 24 pt box (measured from the probe dump); the kit put it flush at the edge (7.5 px right in 3x). Size and symbol were already identical. (4) Row heights: WebKit lays out in 1/64 px and truncated the negative margins that trim UILabel's line box, so each label came out up to 0.03 pt tall (rows 46.375 not 46.333, grouped header 38.656 not 38.667, last separator 1 px low). The margins now round so the label is within 0.01 pt above UIKit's pixel-ceiled height (never below), and a grouped header/footer keeps its bottom margin whole. (5) Label origin snapping (the 1 px high rows, the 26.016/26 note from 032): UIKit puts a label on a device-pixel origin, rounding half up (11.83 pt in a 44 pt row is 12.0); WebKit draws that fraction a pixel high. list-content-view now offsets `.texts` (position: relative; top) to the rounded origin relative to its cell after each layout (ResizeObserver). A transform was tried first and blurred the pad shots, so it is a relative offset. Looked at UIKit/Web/Diff light and dark; remaining diff is 1 px glyph fringes and the thin chevron/checkmark edge. Regression, WebKit pixel mismatch (compare.ts) before -> after, all 19 list-* fixtures + content-unavailable, phone and pad, light and dark: none rises; phone list-inset-grouped 0.04 -> 0, list-width-320/375 0.01 -> 0, list-subtitle-lines 0.49 -> 0, list-plain-sections 0.35 -> 0, list-inset-grouped-sections(+grouped-header) 0.01 -> 0; pad list-inset-grouped 0.03 -> 0, list-subtitle-lines 0.46 -> 0.01, list-plain-sections 0.05 -> 0, list-sidebar 0.32 -> 0.30; the rest unchanged. Story: Lists.stories.ts -> ListContentConfiguration. typecheck, projects:test (75 pass), projects:check-css pass. Not run: UIKit probe regeneration, app-state parity, Chromium, fixtures outside the list set (no baseline captured for them).
- **claude** (2026-11-30T18:59:21.000Z): Moved to Done under Jonathan's standing instruction to move basically-perfect cards along (board 100.00% light and dark, strict diff 0.037% / 0.041%, images looked at, regression clean).
- **claude** (2026-12-01T18:09:24.000Z): Newlines in attributed text (branch `skills-adoption`): VOS Skills gives a rich row a two-line secondaryAttributedText (tags and file count, then the description, joined by "\n"), which UIKit lays out as two lines; UIListContentView rendered runs as inline spans, so the newline folded into a space. A run's "\n" (and U+2028) now break the line with <br>, as UILabel does. Plain text is unchanged.
