---
column: done
labels: [collections]
kit: "src/components/organisms/compositional-layout.ts"
targets: "probe: none; states: project-editor-new, project-editor-edit"
swift-image: "boards/uikit-parity/evidence/039-nscollectionlayoutdecorationitem-backgro/swift.png"
web-image: "boards/uikit-parity/evidence/039-nscollectionlayoutdecorationitem-backgro/web.png"
similarity: 99.99
strict: 0.18
drift: 0.32
similarity-dark: 99.99
strict-dark: 0.19
drift-dark: 0.33
agent-review: pass
story: "stories/components/Lists.stories.ts"
commit: "ba85b81"
updatedAt: 2026-12-01T09:09:27.000Z
---
# NSCollectionLayoutDecorationItem.background

NSCollectionLayoutDecorationItem.background. A grouped rounded background behind the section, with insets


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/039-nscollectionlayoutdecorationitem-backgro/swift.png) | ![Web](evidence/039-nscollectionlayoutdecorationitem-backgro/web.png) | ![Diff](evidence/039-nscollectionlayoutdecorationitem-backgro/diff.png) |
| ![UIKit dark](evidence/039-nscollectionlayoutdecorationitem-backgro/swift-dark.png) | ![Web dark](evidence/039-nscollectionlayoutdecorationitem-backgro/web-dark.png) | ![Diff dark](evidence/039-nscollectionlayoutdecorationitem-backgro/diff-dark.png) |


## Checklist

- [ ] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: app state project-editor-new. Kit class: src/components/organisms/compositional-layout.ts:63.
- **claude** (2026-11-30T12:30:00.000Z): Moved tight → built: the PNG diff is now the only parity check, and this card's light similarity is 73.93% (Close ≥ 95, Tight ≥ 99).
- **claude-worker** (2026-11-30T20:33:00.000Z): Evidence was a full-screen shot (73.93%, the keyboard alone is most of it); replaced with a crop of project-editor-new above the keyboard. Result 99.32 / 99.32, strict 1.17 / 1.17 percent (above target). The grouped rounded backgrounds and insets line up. Residual is outside compositional-layout.ts: UIKit shows the focused-field caret on Name; web cell separators start at x=130 vs 141 px and the last row draws a separator under Summary (list cell / text field separator inset). No kit change.
- **claude** (2026-11-30T21:05:01.000Z): Re-captured aligned (see 033) with device-pixel auto-layout rounding. Light 99.95 / dark 99.95, strict 0.224% / 0.228% (crop project-editor-new, y 826-1606 px). The extra separator under Summary and the 1 px text offsets were capture/rounding artefacts and are gone. Kit fix in collection-view-list-cell.ts: a custom contentView (the text-field cell has no list content view) drew its separator from a 16 pt fallback; it now starts at the cell's leading layout margin (20 pt, x=144 px as in UIKit, was 132). Remaining: UIKit shows the focused Name field's caret; the web field's native caret is not drawn in headless captures (a real browser draws it), so no kit change; placeholder AA. Images opened. Checks: typecheck, projects:test (75 pass), projects:check-css pass; full WebKit fixture regression: no fixture up more than 0.05 pts except pad alert-three-actions light +0.058 (alert animation timing, its dark counterpart improved by the same amount; not a list fixture).
- **claude** (2026-11-30T21:17:15.000Z): Agent review pass; moved to Human Review at Jonathan's request. Re-scored from the board's WebKit crops; diffs show only 1 px glyph fringes (039 also the native caret UIKit shows in the focused field, which headless WebKit does not draw). Full 248-pair WebKit fixture comparison against the pre-wave baseline: no fixture rose more than 0.05 pts, including after the auto-layout rounding change.
- **claude-worker** (2026-11-30T21:24:03.000Z): Caret. Cause: the app does focus Name (activeElement is UI-TEXT-FIELD>INPUT in project-editor-new), but headless WebKit page.screenshot() does not paint the native input caret. Fix in text-field.ts (worktree: main checkout, uncommitted): native caret hidden (caret-color transparent); the kit draws its own 2 pt caret, full line height (22 pt at body), at the selection start, measured on a hidden mirror span and updated on focus/input/keyup/pointerup/select/scroll; steady for 5 s after any move, then blinks (off under prefers-reduced-motion). Only shown while [editing] with a collapsed selection, so unfocused rendering is unchanged; works for ui-search-text-field. UIKit's caret pixels are opaque rgb(66,107,242) in both appearances (not the tint), so the colour is that, overridable with --ui-text-cursor. Result: caret box x 144-149, y 47-112 px matches UIKit exactly in light and dark; 039 99.99 / 99.99, strict 0.183% / 0.186% (was 0.224 / 0.228); diff now only 1 px glyph fringes. Regression on text-field-rounded, search-text-field, search-bar, search-bar-cancel, alert-two/three-actions: identical before/after except pad alert-three-actions light 0.08 to 0.06 (animation timing noise). typecheck, projects:test (75 pass), projects:check-css pass. Images opened.
- **claude** (2026-11-30T21:33:49.000Z): Moved to Done: Jonathan confirmed in chat that the caret now matches. approved-by left empty.
