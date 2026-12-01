---
column: done
agent-review: pass
story: "stories/components/Controls.stories.ts → SearchBar"
labels: [controls-text]
kit: "src/components/molecules/search-bar.ts"
targets: "probe: search-bar, search-bar-cancel; states: search-empty, search-results"
swift-image: "boards/uikit-parity/evidence/053-uisearchbar-scopes/swift.png"
web-image: "boards/uikit-parity/evidence/053-uisearchbar-scopes/web.png"
similarity: 99.99
strict: 0.36
drift: 0.49
similarity-dark: 99.99
strict-dark: 0.38
drift-dark: 0.51
commit: "ba85b81"
updatedAt: 2026-12-01T09:09:27.000Z
---
# UISearchBar scopes

UISearchBar scopes. `scope-button-titles`, `selectedScopeButtonIndexDidChange`; `delegate: UISearchBarDelegate` (`textDidChange`, `searchBarSearchButtonClicked`, cancel, begin / end editing, scope), `autocapitalizationType`


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/053-uisearchbar-scopes/swift.png) | ![Web](evidence/053-uisearchbar-scopes/web.png) | ![Diff](evidence/053-uisearchbar-scopes/diff.png) |
| ![UIKit dark](evidence/053-uisearchbar-scopes/swift-dark.png) | ![Web dark](evidence/053-uisearchbar-scopes/web-dark.png) | ![Diff dark](evidence/053-uisearchbar-scopes/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: probe fixture search-bar. Kit class: src/components/molecules/search-bar.ts:32.
- **claude** (2026-11-30T12:30:00.000Z): Moved tight → close: the PNG diff is now the only parity check, and this card's light similarity is 98.99% (Close ≥ 95, Tight ≥ 99).
- **claude** (2026-11-30T15:00:00.000Z): Fixed two causes in the standalone UISearchBar probe fixture (`search-bar`): (1) UIKit's default-style bar draws a 1-px hairline separator on its top and bottom edges, which the kit lacked; added `::before/::after` hairlines (`--ui-hairline`, `--ui-color-separator`) in search-bar.ts for a bar not held in a navigation item (`:host(:not([slot]))`, since the nav-bar-hosted bar has none); (2) the placeholder is secondaryLabel inside a bar (same grey as the magnifier, measured 132 vs kit 185 light, 152 vs 90 dark), not placeholderText; overridden through `--ui-color-placeholder-text` on the bar's field only, because a bare UISearchTextField keeps placeholderText (first attempt in search-text-field.ts dropped `search-text-field` to 99.46, reverted). Result: search-bar light 98.99 -> 99.99, dark 99.99 (board pair: fixture cropped to the 378 pt visible window width on both sides, since UIKit's snapshot has 44 pt of blank outside the window). Looked at UIKit, Web, Diff light and dark: remaining diff is 1 px glyph/magnifier edge fringes only. Also: search-bar-cancel 99.80 / 99.79 and search-text-field 99.99 / 99.98 vs probe-out (no regression). Added story SearchBar in Controls.stories.ts. typecheck, projects:test, projects:check-css pass. NOT run: app-state captures (search-empty, search-results) and the other harness fixtures; placeholder colour is also changed in nav-bar-hosted search bars, unverified there. The `scope-button-titles` scope bar itself has no probe fixture, so it is covered by the story only.
- **claude** (2026-11-30T17:41:59.000Z): Moved to Done at Jonathan's instruction ("everything in HR looks good to me").
