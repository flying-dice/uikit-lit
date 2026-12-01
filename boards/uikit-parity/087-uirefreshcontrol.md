---
column: behaviour-review
agent: claude-worker
labels: [beyond-app]
story: "stories/components/Pickers.stories.ts → RefreshControl"
updatedAt: 2026-12-01T00:39:26.000Z
behaviour-checks: pass
kit: "src/components/atoms/refresh-control.ts, src/foundation/refresh-model.ts"
agent-review: pass
kind: behaviour
---
# UIRefreshControl

Pull-to-refresh control for scroll views.

## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)
- [x] Resting height and title extra height measured on UIKit (harness/behaviour-constants-2.json, test/effects.test.ts)
- [ ] Estimate: pull threshold (60 pt), rubber-band resistance (0.5), spoke reveal progress
- [x] Provenance: control height 60, resting inset 60, title extra height 21.333 and title alpha 0.00505 per pt: measured on UIKit (harness/behaviour-constants-2.json 087, asserted in test/effects.test.ts)
- [x] Provenance: pull threshold 60 pt and rubber-band resistance 0.5: estimate (trigger needs a drag end, not observable)
- [ ] Gap: spinner spoke reveal and the pulled/refreshing spinner visuals are not measured on UIKit (no deterministic frame: see 00:39 and 03:53 entries); the element's gesture wiring is not exercised in a browser

## Comments

- **claude-worker** (2026-11-30T23:48:38.000Z): UIRefreshControl built: <ui-refresh-control> placed first in a scrolling element, pull from scrollTop 0 (touch and mouse) reveals a spinner, release past 60 pt fires valueChanged and holds at 60 pt until endRefreshing; beginRefreshing is silent. State machine tested in test/pickers.test.ts:42-56. Gesture wiring not exercised in a browser here (no DOM test harness), only the model; thresholds are estimates, no UIKit probe, no PNG score. Files: src/components/atoms/refresh-control.ts:1, src/foundation/refresh-model.ts:1; story stories/components/Pickers.stories.ts. Checks: npm test (pickers.test.ts added to the script), projects:test 75/75, projects:check-css clean; npm run typecheck has no errors in these files (remaining errors are other workers' drag-and-drop files). Card left in in-progress.
- **claude-worker** (2026-12-01T00:39:26.000Z): No UIKit evidence: SKIPPED honestly. A Swift fixture refreshControl exists in Probe.swift (UIScrollView + UIRefreshControl) but is not in fixtures.json. A programmatic contentOffset does not reveal the control (the pulled spokes are drawn only for a user drag), and beginRefreshing() shows an animated, fading-in spinner whose frame varies run to run; freezing layer clocks with speed 0 either varied (clock at 'now') or showed nothing (fixed timeOffset: identical output at 0.3 s and 1.0 s, spinner invisible). So no deterministic frame; the refresh threshold (60 pt) and the spinner glyph stay unmeasured. Kit file unchanged.
- **claude** (2026-12-01T02:14:06.000Z): UIKit measurement added (probe/Sources/Behaviour2.swift: UIScrollView / UITableView / titled / in-navigation-controller scroll views on iPhone 16 Pro, iOS 18.2; public API only: refreshControl.frame, adjustedContentInset, subview frames; harness/behaviour-constants-2.json). Measured on UIKit: frame height 60 at all pull distances and rest; beginRefreshing() raises adjustedContentInset.top by exactly 60 (62 -> 122), so the resting inset is 60 (kit value confirmed); with an attributedTitle the frame is 81.333 tall and the inset grows by 81.333 (the kit had a fixed 60); the title label alpha is 0 at rest and grows linearly with the pull, 0.101 per 20 pt (0.00505/pt) with a title; the spinner view is 100 x 100 (scaled 1.01 while refreshing); endRefreshing animates the inset back over about 0.9 s. Fix in src/foundation/refresh-model.ts and src/components/atoms/refresh-control.ts: restingInset per instance (60, or 60 + titleExtra 21.333 with a title), titleAlphaPerPoint 0.00505, and the kit's title fades in with the pull and is hidden while refreshing. Not measurable: the refresh trigger distance (setContentOffset to -120 pt never starts a refresh: the trigger needs a drag end) and the rubber-band resistance 0.5 stay estimates; the spoke-reveal progress is not probed (a programmatic offset does not draw it, see the 00:39 entry). No PNG change for the untitled control (title is the only visual change). npm test, typecheck, projects:test, check-css pass.

- **claude** (2026-12-01T03:53:07.000Z): Retried with whole-screen snapshots (probe kind refreshPull): (a) contentOffset -50 set programmatically on a full-screen UIScrollView with a refresh control: rc.frame (0,-50,402,60), the content view reports alpha 1 but the screen snapshot is entirely blank (pull spokes draw only for a real drag), identical across two runs; (b) beginRefreshing at rest, 1.0 s wait: the spinner is captured (8 spokes at one fixed phase) but it is animated, so the phase depends on timing and was not verified as stable. No deterministic pull frame, so no fixture or score added; the probe kinds stay in probe/Sources/Probe.swift.
- **claude** (2026-12-01T09:14:00.000Z): Gate fix and agent review: kit field set to refresh-control.ts and refresh-model.ts (story field was already valid). Decision on placement: there is no usable UIKit image (programmatic offset draws no spokes, beginRefreshing spinner phase is time-dependent), so the PNG flow cannot score it; the model belongs in Behaviour Review, with the visuals stated as UNMEASURED (spoke reveal, spinner glyph, rubber-band feel). Tests: test/pickers.test.ts (threshold, silent beginRefreshing) and test/effects.test.ts (measured heights/alpha). PASS for the measured state-machine behaviour; the visual fidelity of the spinner is an open gap a human should weigh.
- **claude** (2026-12-01T09:15:46.000Z): To Behaviour Review: behaviour-gate.mjs pass, agent review pass, typecheck, npm test, projects:test and check-css green. No UIKit image exists for this card (no visible output, or out of process / not deterministic), so the PNG gate does not apply. The checklist labels every threshold measured on UIKit, documented value or estimate; the human reads those labels and approves or sends it back.
