---
column: human-review
labels: [beyond-app]
updatedAt: 2026-12-01T00:10:36.000Z
kit: "src/foundation/blur-effect.ts"
swift-image: "boards/uikit-parity/evidence/094-uiblureffect/swift.png"
web-image: "boards/uikit-parity/evidence/094-uiblureffect/web.png"
similarity: 100
similarity-dark: 100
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
