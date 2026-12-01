---
column: in-progress
labels: [beyond-app]
updatedAt: 2026-12-01T10:11:24.000Z
kit: "src/foundation/blur-effect.ts"
swift-image: "boards/uikit-parity/evidence/094-uiblureffect/swift.png"
web-image: "boards/uikit-parity/evidence/094-uiblureffect/web.png"
similarity: 97.3
strict: 7.17
drift: 31.1
similarity-dark: 97.72
strict-dark: 3.93
drift-dark: 28.11
agent-review: pass
story: "stories/components/Effects.stories.ts → BlurEffect"
---
# UIBlurEffect

Blur effect applied through a UIVisualEffectView.

| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/094-uiblureffect/swift.png) | ![Web](evidence/094-uiblureffect/web.png) | ![Diff](evidence/094-uiblureffect/diff.png) |
| ![UIKit dark](evidence/094-uiblureffect/swift-dark.png) | ![Web dark](evidence/094-uiblureffect/web-dark.png) |

## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T23:55:32.000Z): UIBlurEffect(style:) and UIVibrancyEffect added as effect objects over the existing tokens/materials recipes (all 21 styles resolve in both appearances; layers(dark) splits blur from tint). Tests in test/effects.test.ts. NOT scored: there is no UIKit snapshot of the material styles in probe-out (no material fixture), and building a Swift probe fixture was out of scope; WebKit page.screenshot() also drops backdrop-filter, and generated recipes keep their tint in filters, so a web crop would not be a blur-faithful pair. No PNG score. Story: BlurEffect in stories/components/Effects.stories.ts. Checks: npm run typecheck, npm test (new test/effects.test.ts). Worktree: main checkout, uncommitted.

- **claude** (2026-12-01T00:31:32.000Z): Added the UIKit probe fixture blur-grid (probe/Sources/Probe.swift `blurGrid`, harness/fixtures.json, harness/web/render.ts): 20 UIBlurEffect.Style cases (extraDark is unavailable on iOS) in UIVisualEffectView swatches over 12 pt colour stripes, light and dark, iOS 18.2 (snapshots copied into probe-out). Fitted each style against UIKit's pixels: the recipe blur radius is right (CSS sigma = inputRadius), but the saturate / luminance-curve / tint overlays were not: the old materialCSS chain was off by 11-30 (of 255) per swatch pixel (the chrome materials rendered pure white where UIKit is 218-240). UIBlurEffect.css()/layers() in blur-effect.ts now return a fitted `blur(r) contrast(c) brightness(k) saturate(s)` chain per style and appearance (affine map first so nothing clips), with a transparent tint layer; swatch error against UIKit 0.8-3.4 (was 7-30), except `light` and `regular` (light) at about 7, which is the left edge (Chromium's backdrop-filter edge handling differs from UIKit's normalised edges). Evidence: Chromium capture, because WebKit page.screenshot() drops backdrop-filter and the BLUR=1 mode only blurs overlay hosts; blur-grid pair 1134x1356, score 100.00 / 100.00 (pixelmatch threshold 0.1 is lenient on smooth pastels), strict (any channel >24) 0.40% light / 0.14% dark. Looked at the images: swatch colours and gradients agree. NOT DONE: the consumers (ui-visual-effect-view, menus, alerts, bars) still call tokens/materials.ts materialCSS, which I do not own; the fitted table in blur-effect.ts should replace materialCSS there (a change WebKit captures cannot see, since they drop the blur). extraDark is an alias of dark. The fit is for one backdrop (saturated stripes, black/white, grey); the hue of the chrome materials is approximated by a grey offset. Worktree: main checkout, uncommitted.
- **claude** (2026-12-01T00:38:47.000Z): To Human Review (slightly off). Fitted blur recipes score 100.00% / 100.00% (strict 0.40% / 0.14%) on the new blur-grid probe, but the evidence is Chromium (WebKit page.screenshot drops backdrop-filter), light and regular (light) are ~7/255 off at the left edge, and ui-visual-effect-view, menus, alerts and bars still use materialCSS in src/tokens/materials.ts rather than the fitted table.
- **claude** (2026-12-01T10:12:00.000Z): UIBlurEffect consumers, decided by measurement (WebKit blur-faithful capture: harness/capture-web.ts with BLUR=1, blur-shot.ts now treats ui-visual-effect-view as a backdrop host, and BLUREDGE=outside reads the backdrop beyond the box as a browser does; the blur-grid fixture now renders real <ui-visual-effect-view> elements). (1) ui-visual-effect-view swapped to UIBlurEffect.css() (the fitted chain): blur-grid pair vs UIKit 97.30 / 97.72 (strict 7.17 / 3.93, drift 31.1 / 28.1) against 91.35 / 85.91 (strict 22.95 / 24.17, drift 55.7 / 54.8) with the old materialCSS recipe: KEPT. Residual is mostly hue in the chrome materials and the emulator's colour maths, not the chain. The board evidence (evidence/094-uiblureffect) is now this WebKit pair (it was Chromium, 100.00 / 100.00): the lower score is the honest WebKit-emulated number; the Chromium pair scored 100 only under pixelmatch's lenient threshold. (2) menu: swapped materialLayers() to the fitted systemMaterial chain (transparent tint): menu fixture unchanged (0.04 / 0.04 pad, 0.04 phone), but the tint no longer paints where WebKit's screenshot drops backdrop-filter, so the board's ordinary capture would show a see-through menu: REVERTED. (3) alert-controller: same swap raised alert-two-actions (light) mismatch 0 -> 2.49 pad and 0.01 -> 10.07 phone: REVERTED. action-sheet fixtures: not separately swapped (same materialLayers path as the alert, same reason). (4) nav bar, tab bar, window sheet material, toolbar: blur-shot only blurs overlay hosts, so those layers are unblurred in every WebKit capture and a swap cannot be measured: left on materialCSS / their split layers. No dead code proved unused (materialCSS is still the nav/tab/window recipe and the fallback inside blur-effect.ts; layers() is the API). blur-effect.ts header now says which consumer uses which recipe. Worktree: main checkout, uncommitted.
- **claude** (2026-12-01T10:13:12.000Z): Back to In Progress: the evidence is now the WebKit blur-faithful pair (it was Chromium at 100.00%): 97.30% / 97.72%, strict 7.17% / 3.93%, drift 31% / 28%, below the 99.5% gate. The fitted chain is still far better than the old materialCSS recipe on this fixture (91.35 / 85.91, strict 23%). Only ui-visual-effect-view uses it: menus (tint would not paint where WebKit's screenshot drops backdrop-filter) and alerts (raised alert-two-actions to 2.5-10%) were reverted. Needs per-style refits against the WebKit capture.
- **claude** (2026-12-01T17:55:14.000Z): UIVisualEffectView.contentView (branch `skills-adoption`, from adopting the kit in VOS Skills): Swift puts an effect view's subviews in `contentView` (`effectView.contentView.addSubview(label)`); the kit had no such property, so that line could not be mirrored. Added `contentView`, returning the effect view itself (its slotted children already draw above the backdrop). API only; no pixels change.
