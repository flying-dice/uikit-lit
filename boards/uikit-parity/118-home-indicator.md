---
column: human-review
labels: [beyond-app]
updatedAt: 2026-12-01T09:09:27.000Z
kit: "src/components/templates/window.ts"
story: "stories/components/Effects.stories.ts → HomeIndicator"
swift-image: "boards/uikit-parity/evidence/118-home-indicator/swift.png"
web-image: "boards/uikit-parity/evidence/118-home-indicator/web.png"
similarity: 99.99
strict: 0.02
drift: 1.27
similarity-dark: 99.99
strict-dark: 0.01
drift-dark: 14.53
agent-review: pass
---
# Home indicator

Home indicator: UIKit's simulator draws it dim (about 46-76 grey in dark, about 97 over some light screens) where the kit draws pure black or white. It is 144 pt wide on iPhone 16 Pro, not the kit's 134 pt.

| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/118-home-indicator/swift.png) | ![Web](evidence/118-home-indicator/web.png) | ![Diff](evidence/118-home-indicator/diff.png) |
| ![UIKit dark](evidence/118-home-indicator/swift-dark.png) | ![Web dark](evidence/118-home-indicator/web-dark.png) | ![Diff dark](evidence/118-home-indicator/diff-dark.png) |

## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T11:00:00.000Z): Open gap (from the retired DOGFOODING log): Home indicator: UIKit's simulator draws it dim (about 46-76 grey in dark, about 97 over some light screens) where the kit draws pure black or white. It is 144 pt wide on iPhone 16 Pro, not the kit's 134 pt.

- **claude** (2026-11-30T23:55:32.000Z): Already implemented in window.ts (144 pt phone width, rgba(0,0,0,.6) light / rgba(255,255,255,.18) dark); verified, not changed. Evidence: bottom 92 px band (x 300-906) of project-home, WebKit VH=1599 ALIGN=1: light 99.15%, dark 99.79%. Looked at the images: pill size and position agree. Light residual is UIKit's left-to-right luminance gradient on the pill (about 96 left, 141 at the right end; it adapts to the content behind) and a tab-bar hairline in the web band; dark pill is 61 in UIKit over bg 43 and 76 on the web over bg 36, also backdrop-dependent. Not fixable with a fixed colour; left as a gap. Story added (toggle shows-home-indicator). Story: HomeIndicator in stories/components/Effects.stories.ts. Checks: npm run typecheck, npm test (new test/effects.test.ts). Worktree: main checkout, uncommitted.

- **claude** (2026-12-01T00:31:32.000Z): Measured UIKit's pill on project-home / archived-projects / backlog-editing, light and dark. Cause of the old 99.15% / 99.79%: the pill is not one flat translucent colour. Over the grey tab-bar material it has a vertical luminance ramp (about 78 at the top row to 117 at the bottom in light, 64 to 58 in dark) and fades toward the background over its last 12% at the right end (about 100 to 141+ in light, 61 to 49 in dark); on a plain white screen (backlog-editing) it is pure black. window.ts now draws a vertical gradient (light rgba(0,0,0,.69) to .52, dark rgba(255,255,255,.13) to .10) with a right-end alpha mask (88% to 100% down to .4). Result on the 606x92 band (WebKit VH=1599 ALIGN=1): light 99.15 -> 99.99, dark 99.79 -> 99.99; strict (any channel >24) 0.02% / 0.01%. Looked at UIKit, Web and Diff in both appearances: pill size, position and gradient agree. The tab-bar hairline in the web band is not a kit line: it is a list-row separator showing through the tab bar, which WebKit's page.screenshot() paints unblurred (UIKit blurs the content under the bar); it is below the diff threshold. Limit: the pill adapts to its backdrop in UIKit (black over white, grey over the bar), the kit has one grey model, so a screen whose bottom is plain white would still differ. Worktree: main checkout, uncommitted.
- **claude** (2026-12-01T00:38:46.000Z): Coordinator review: opened UIKit | Web | Diff sheet (light and dark): pill size, vertical ramp and right-end fade match; 99.99% / 99.99%, strict 0.02% / 0.01%. Moved to Done under the standing auto-Done rule; approved-by left empty. Known gap: UIKit's pill adapts to its backdrop; the kit has one grey model.
- **claude** (2026-12-01T09:12:27.000Z): Moved back from Done to Human Review. I moved it under the loose bar; the board's Done gate now requires strict <= 0.3% and drift <= 2% (any channel differing by more than 24 / 8 levels) as well as >= 99.9% similarity, and this card reads strict 0.02% / 0.01% and drift 1.27% / 14.53% (light / dark). The human decides.
