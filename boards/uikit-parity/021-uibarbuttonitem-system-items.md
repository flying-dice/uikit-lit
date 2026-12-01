---
column: done
agent-review: pass
labels: [bars-menus]
kit: "src/components/molecules/bar-button-item.ts"
story: "stories/components/Toolbars.stories.ts → BarButtonItemSystemItems"
targets: "probe: nav-bar-items; states: projects-list, issue-editor-new, pages"
swift-image: "boards/uikit-parity/evidence/021-uibarbuttonitem-system-items/swift.png"
web-image: "boards/uikit-parity/evidence/021-uibarbuttonitem-system-items/web.png"
similarity: 100
strict: 0.09
drift: 0.11
similarity-dark: 100
strict-dark: 0.09
drift-dark: 0.11
commit: "ba85b81"
updatedAt: 2026-12-01T09:09:27.000Z
---
# UIBarButtonItem system items

UIBarButtonItem system items. Present with UIKit semantics.


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/021-uibarbuttonitem-system-items/swift.png) | ![Web](evidence/021-uibarbuttonitem-system-items/web.png) | ![Diff](evidence/021-uibarbuttonitem-system-items/diff.png) |
| ![UIKit dark](evidence/021-uibarbuttonitem-system-items/swift-dark.png) | ![Web dark](evidence/021-uibarbuttonitem-system-items/web-dark.png) | ![Diff dark](evidence/021-uibarbuttonitem-system-items/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: probe fixture nav-bar-items. Kit class: src/components/molecules/bar-button-item.ts:39.
- **claude** (2026-11-30T12:30:00.000Z): Moved tight → built: the PNG diff is now the only parity check, and this card's light similarity is 77.2% (Close ≥ 95, Tight ≥ 99).
- **claude** (2026-11-30T15:00:00.000Z): Two causes. (1) The 77.2% was framing, not the component: the board pair was the full UIKit snapshot (which includes the probe's 16 pt margin, 434x192 pt) against the web clip (402x176, margin cut at the screen edge), so everything was offset by 16 pt. Rebuilt the pair as the nav-bar-items bar only (phone 402x160 pt at 3x stacked over pad 1032x160 pt at 2x), UIKit cropped to the same rect, light and dark. With the framing fixed the real mismatch was 0.10% phone, 0.03% pad. (2) Real defect: the share glyph drew 5 px (1.67 pt) too low (UIKit visible outline rows 198-268, web 203-273). UIKit sits a bar symbol by its baseline, not at the centre of its image box (probe frames: share 29.67 pt tall, baseline 4, top 62.0; plus 21.67 pt, baseline 2, top 67.33; toolbar trash, share and pencil all put their baseline at 31.33 in a 44 pt bar). Fix in src/components/molecules/bar-button-item.ts (#alignGlyph): translate the glyph by 6 + baseline - height/2 pt; 6 pt is a measured constant (fits share -1.67 and plus -0.2 pt; the kit's symbol table baseline is 7.33/4.67 for these, not the UIKit-reported 4/2, so the constant is for the kit's values). Result: similarity 100.00 light, 100.00 dark on the board pair (WebKit); the diff has only yellow anti-aliasing fringes on text and glyph edges. Regression, WebKit pixel mismatch % light/dark before -> after: phone nav-bar-standard 0/0 -> 0/0, nav-bar-items 0.1/0.1 -> 0/0, nav-bar-back 0/0 -> 0/0, nav-bar-large 0/0 -> 0/0, toolbar 1.82/1.40 -> 0.86/0.85, menu 0.01/0.01 -> same, tab-bar 0.96/0.62 -> same, tab-bar-controller 0.04/0.01 -> same; pad nav-bar-standard 0/0, nav-bar-items 0.03/0.03 -> 0/0, nav-bar-back 0/0, nav-bar-large 0/0, toolbar 1.55/0.96 -> 0.30/0.31, menu 0.04/0.03 same, tab-bar 2.10/1.60 same, tab-bar-controller 0.03/0.07 same. Nothing rose. Looked at UIKit, Web, Diff in light and dark (phone and pad) and a 8x zoom of the share glyph before the fix. Story: Components/Toolbar, "Bar button item (UIBarButtonItem system items)" in stories/components/Toolbars.stories.ts (live example plus usage). Ran typecheck, projects:test (75 pass), projects:check-css. Did NOT run: Storybook, the Projects app parity states (projects-list, issue-editor-new, pages), Chromium, or any fixture outside the list above. The card's listed app states were not re-scored; the 77% figure was the unframed pair. Edited only bar-button-item.ts, the story, this card and its evidence.
- **claude** (2026-11-30T18:43:24.000Z): Moved to Done under Jonathan's standing instruction to move basically-perfect cards along (board score >= 99.9 light and dark, strict diff under 0.25% of pixels differing by more than 24 levels, images looked at, no unresolved visible defect, regression table clean).
