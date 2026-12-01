---
column: done
labels: [collections]
kit: "src/components/organisms/collection-view.ts"
targets: "probe: list-plain; states: backlog, pages"
swift-image: "boards/uikit-parity/evidence/032-uicollectionview-cellregistration-supple/swift.png"
web-image: "boards/uikit-parity/evidence/032-uicollectionview-cellregistration-supple/web.png"
similarity: 100
strict: 0.04
drift: 0.05
similarity-dark: 100
strict-dark: 0.04
drift-dark: 0.05
agent-review: pass
story: "stories/components/Lists.stories.ts → CellRegistration"
commit: "ba85b81"
updatedAt: 2026-12-01T09:09:27.000Z
---
# UICollectionView.CellRegistration / SupplementaryRegistration

UICollectionView.CellRegistration / SupplementaryRegistration. `new UICollectionView.CellRegistration(handler)`, `dequeueConfiguredReusableCell`, header and footer registrations (rendered as section header / footer text)


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/032-uicollectionview-cellregistration-supple/swift.png) | ![Web](evidence/032-uicollectionview-cellregistration-supple/web.png) | ![Diff](evidence/032-uicollectionview-cellregistration-supple/diff.png) |
| ![UIKit dark](evidence/032-uicollectionview-cellregistration-supple/swift-dark.png) | ![Web dark](evidence/032-uicollectionview-cellregistration-supple/web-dark.png) | ![Diff dark](evidence/032-uicollectionview-cellregistration-supple/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: probe fixture list-plain. Kit class: src/components/organisms/collection-view.ts:118.
- **claude** (2026-11-30T12:30:00.000Z): Moved tight → built: the PNG diff is now the only parity check, and this card's light similarity is 91.61% (Close ≥ 95, Tight ≥ 99).
- **claude** (2026-11-30T18:10:00.000Z): Two causes behind the 91.61%. (1) Evidence framing, not the kit: web.png was the raw WebKit clip, 1206 px wide, while UIKit's probe snapshot is 1266 px with a 16 pt transparent margin; compare.ts pads the web side back by `clipPad` but the card's pair did not, so the whole list sat 48 px left. Rebuilt both pairs as the list rect only (390x300 pt, 1170x900 px, UIKit crop at x48,y48; web padded by clipPad then cropped identically), light and dark. (2) A real kit defect: a plain list draws a separator under each section's last row, but `:host(:last-child) .separator:not(.top) { display:none }` removed it, so list-plain lacked the bottom hairline (UIKit y=455 px in the full probe image). Fix in src/components/molecules/collection-view-list-cell.ts (the cause is in the cell, not collection-view.ts): the bottom separator gets class `plain` when env.appearance is plain and the last-child rule skips it; grouped and inset-grouped unchanged (their edge is the section's own hairline). Measured on the board's pair: 99.89% before the fix (framing corrected, separator missing) to 100.00% light and 100.00% dark after. Looked at UIKit, Web and Diff in light and dark: header, both rows, three separators and text match; the one visible residual is the first row's Title, 1 device px (0.33 pt) higher in web than UIKit (ink rows 190-227 vs 191-228 px at 3x), pixelmatch counts it as anti-aliasing. Cause: the plain header box is 26.016 pt in WebKit (18.016 text box, 1/64 pt over UIKit's 18) so the 44 pt row starts at y 168.016 and the 11.857 pt centred label snaps one pixel up; not fixed here (list-content-view line boxes, shared with every cell). Regression: all 18 list fixtures, phone and pad, light and dark, pixel mismatch % from compare.ts before / after: list-plain 0.09 to 0 (phone), 0.13 to 0 (pad); pad list-plain-sections 0.28 to 0.05, pad list-subtitle-lines 0.54 to 0.46; phone list-plain-sections 0.30 to 0.35 and list-subtitle-lines 0.44 to 0.49 (exact 0.0494 each: the new bottom hairline is drawn but 1 px low, because web rows are 46.375 pt against UIKit's 46.333 and the offset accumulates past the first section; before, that line was missing); all others unchanged (list-inset-grouped 0.04/0.03, list-prominent-header 0.32/0.28, list-sidebar 0.32, list-width-* 0 to 0.01, inset-grouped-sections 0.01/0). Dark equals light throughout. Also noted, not fixed: in list-plain-sections the separator between 'Release checklist' and 'Design review notes' is missing in web (pre-existing; row height 46.375 vs 46.333 fractional layout). Story: Lists.stories.ts CellRegistration (live plain list with cell and header registration, usage code in the docs description). typecheck, projects:test (75 pass), projects:check-css pass. Not run: Storybook render of the new story, app-state parity captures (the bottom separator now also shows on plain lists in the Projects app, as in UIKit; examples/projects/parity not re-captured), pad-only fixtures other than list-*. Uncommitted in the main checkout; files: collection-view-list-cell.ts, stories/components/Lists.stories.ts, this card and its evidence.
- **claude** (2026-11-30T18:25:56.000Z): Moved to Done at Jonathan's instruction ("the items in HR LGTM").
