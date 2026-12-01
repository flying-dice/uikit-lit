---
column: human-review
labels: [controls-text]
story: "stories/components/NavigationExtras.stories.ts → FindInteraction"
swift-image: "boards/uikit-parity/evidence/079-uifindinteraction/swift.png"
web-image: "boards/uikit-parity/evidence/079-uifindinteraction/web.png"
similarity: 99.66
strict: 1.02
drift: 1.56
similarity-dark: 99.67
strict-dark: 1.04
drift-dark: 1.68
agent-review: pass
updatedAt: 2026-12-01T09:09:27.000Z
---
# UIFindInteraction

Deferred by DESIGN.md §0 (CATALOG: §0). Used in: PG, SR, BD, ALL


## Comments

- **claude** (2026-11-30T23:43:47.000Z): Claimed from Deferred to In Progress by the backlog worker. Searched src/, harness/, test/, stories/ first: nothing built. Plan: logic model in new kit files plus tests and a story.
- **claude** (2026-11-30T23:46:46.000Z): Built UIFindInteraction, UIFindSession and UITextSearching with UIPlainTextSearching (case, startsWith / fullWord, next / previous wrap, replace current / all, 'n of m' summary) in src/foundation/find-interaction.ts:1-120. Tests pass. Not done: the find bar UI and find-in-page highlights over text-view.ts (off limits) have no UIKit probe, so no visual and no PNG score. Story Components/Navigation extras.
- **claude** (2026-12-01T02:14:06.000Z): Not measurable on UIKit by a probe: find interaction (system find bar); no value is readable through public API in this runtime, so constants in this card remain estimates/documented behaviour (see harness/behaviour-constants-2.json notMeasurable).

- **claude** (2026-12-01T03:26:13.000Z): Built the find navigator visuals and measured them against real UIKit. UIKit CAN present it in a probe: a UITextView with isFindInteractionEnabled, becomeFirstResponder, findInteraction.searchText = "fox", presentFindNavigator(showingReplace:), then a whole-screen snapshot (UIScreen.snapshotView, since the bar lives in the keyboard window and drawHierarchy on the app window omits it). New probe kind findNavigator (probe/Sources/Probe.swift, Built.screenSnapshot), fixtures find-navigator and find-navigator-replace (harness/fixtures.json, phone, iOS 18.2) with web twins in harness/web/render.ts. Kit: <ui-find-bar> (Done, search field with "n of m" and clear, up/down chevrons, replace row) driven by UIFindInteraction/UIFindSession, and <ui-find-highlights> (the page veil with a hole and pill per result, yellow current result with shadow and black 0.75 glyphs) in src/components/organisms/find-bar.ts; text-view.ts untouched (results are measured from its own text node, a textarea via a mirror). Measured values: bar 83 pt (49 + 34 home indicator; replace 132), fills 208,210,216 / 43,43,43, field 227 x 40 pt at x 77.7 (replace 214.3 x 38.3, second row 57.7 pt down), veil alpha 0.2 light / 0.48 dark, pill = line fragment, current pill +4 pt a side. Evidence 079-uifindinteraction = the highlight strip (top 200 px) over the bar (bottom 249 px) of find-navigator, 3 px trimmed off each edge (UIKit's screen snapshot has a 1 px edge line there). Looked at UIKit, Web, Diff in both appearances. Measured: 99.66% light / 99.67% dark, strict (>24) 1.02% / 1.04%; the replace variant bar alone 99.64% / 99.64%, strict 1.3%. What is left is glyph fringe (SF at 15-17 pt, chevron strokes) and the pills' corner radius (6 pt fitted by diff, 8 was worse). Not done: no 99.9 (fringes); the find bar's options menu (search-field magnifier menu: Contains, Starts With, Full Words, Match Case) is not built or probed; find-in-page for a text view's own editing (no text-view search hook added, UITextSearching is still the model). Story Components/Navigation extras: FindInteraction is now live (<ui-find-bar> + <ui-find-highlights> over a text view, query/replace controls). Files: src/components/organisms/find-bar.ts, organisms/index.ts, harness/web/render.ts, stories/components/NavigationExtras.stories.ts, probe/Sources/Probe.swift. Regression: full capture 147 fixtures (phone 67, pad 80), 0 capture errors after one retry round, 268 light/dark pairs compared to f4: no rise over 0.05 except alert-two-actions dark 0.02 -> 0.10 (+0.08), an alert-controller.ts fixture this card does not touch (that file is modified by another worker); typecheck clean for these files (only system-picker-views.ts errors, another worker's), projects:test 75/75, projects:check-css clean, npm test passes.
- **claude** (2026-12-01T03:31:45.000Z): To Human Review (slightly off, agent review pass; typecheck, npm test, projects:test, check-css green). 99.66% / 99.67%, strict 1.02% / 1.04% on the highlight strip over the find bar (replace variant's bar alone 99.64%). Off: glyph fringes and the highlight pill corner radius (8 scored worse than the kept 6); the find bar's options menu (Contains, Starts With, Full Words, Match Case) is not built. UIKit can present the find bar headless (becomeFirstResponder + presentFindNavigator); the bar lives in the keyboard window so the probe uses UIScreen.snapshotView.
