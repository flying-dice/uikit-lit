---
column: done
labels: [controls-text]
kit: "src/components/molecules/content-unavailable-configuration.ts"
targets: "probe: content-unavailable; states: projects-list-empty, recent-empty, backlog-empty"
swift-image: "boards/uikit-parity/evidence/051-uicontentunavailableconfiguration-empty/swift.png"
web-image: "boards/uikit-parity/evidence/051-uicontentunavailableconfiguration-empty/web.png"
similarity: 99.92
strict: 0.44
drift: 0.52
similarity-dark: 99.92
strict-dark: 0.46
drift-dark: 0.54
agent-review: pass
story: "stories/components/Lists.stories.ts → ContentUnavailable"
commit: "ba85b81"
updatedAt: 2026-12-01T09:09:27.000Z
---
# UIContentUnavailableConfiguration .empty() / .search() with button; contentUnavailableConfiguration on controllers

UIContentUnavailableConfiguration .empty() / .search() with button; contentUnavailableConfiguration on controllers. `UIContentUnavailableConfiguration.empty()` / `.search()` with image, text, secondary text, `button` (style) and `buttonProperties.primaryAction`; `contentUnavailableConfiguration` ...


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/051-uicontentunavailableconfiguration-empty/swift.png) | ![Web](evidence/051-uicontentunavailableconfiguration-empty/web.png) | ![Diff](evidence/051-uicontentunavailableconfiguration-empty/diff.png) |
| ![UIKit dark](evidence/051-uicontentunavailableconfiguration-empty/swift-dark.png) | ![Web dark](evidence/051-uicontentunavailableconfiguration-empty/web-dark.png) | ![Diff dark](evidence/051-uicontentunavailableconfiguration-empty/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: probe fixture content-unavailable. Kit class: src/components/molecules/content-unavailable-configuration.ts:22.
- **claude** (2026-11-30T12:30:00.000Z): Moved tight → close: the PNG diff is now the only parity check, and this card's light similarity is 98.88% (Close ≥ 95, Tight ≥ 99).
- **claude** (2026-11-30T17:45:00.000Z): Fix: ui-content-unavailable-view centred its block in the full box, but UIKit's block sits 3.5 pt lower (stack gaps already within 0.7 pt), so the star/title/secondary/button were 2.3/3.3/4/4.3 pt too high; added 7 px to the host's top padding (src/components/molecules/content-unavailable-view.ts). Measured: 98.97% to 99.92% light, 98.97% to 99.92% dark. Evidence: new cropped pair from probe fixture content-unavailable (UIKit 1266x1296; the web clip is 1134 wide because the fixture sits at x=40 in a 402 pt screen, so the web shot is padded 132 px transparent on the right, as compare.ts does). Looked at UIKit, Web and Diff in light and dark at 2x: colours, weights, widths match; remaining diff is sub-point fringes (star about 1 pt low and slightly small stand-in glyph, button 0.7 pt high, secondary 0.3 pt high). Added story Lists.stories.ts ContentUnavailable with live example and usage code. typecheck, projects:test, projects:check-css pass. Not run: other harness fixtures (none use ui-content-unavailable-view; the padding also reaches collection-view/view-controller empty states, so the projects-list-empty, recent-empty, backlog-empty app states were NOT re-captured), Storybook render check. Changes uncommitted in main checkout.
- **claude** (2026-11-30T17:41:59.000Z): Moved to Done at Jonathan's instruction ("everything in HR looks good to me").
- **claude** (2026-11-30T22:16:34.000Z): Round 2 note: content-unavailable-view.ts keeps the +7 px top padding for standalone, popover and ordinary view-controller hosting; only a full-screen search presentation drops it (card 007). Probe content-unavailable pad 0.08/0.08, phone 0.00/0.00.
