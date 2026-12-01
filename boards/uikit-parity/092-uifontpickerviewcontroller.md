---
column: human-review
labels: [beyond-app]
swift-image: "boards/uikit-parity/evidence/092-uifontpickerviewcontroller/swift.png"
web-image: "boards/uikit-parity/evidence/092-uifontpickerviewcontroller/web.png"
similarity: 99.78
strict: 1.15
drift: 1.29
similarity-dark: 99.79
strict-dark: 1.14
drift-dark: 1.29
agent-review: pass
story: "stories/components/System.stories.ts → FontPicker"
updatedAt: 2026-12-01T09:09:27.000Z
---
# UIFontPickerViewController

System font picker listing installed font families.

| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/092-uifontpickerviewcontroller/swift.png) | ![Web](evidence/092-uifontpickerviewcontroller/web.png) | ![Diff](evidence/092-uifontpickerviewcontroller/diff.png) |
| ![UIKit dark](evidence/092-uifontpickerviewcontroller/swift-dark.png) | ![Web dark](evidence/092-uifontpickerviewcontroller/web-dark.png) | ![Diff dark](evidence/092-uifontpickerviewcontroller/diff-dark.png) |

## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T23:46:18.000Z): Built UIFontPickerViewController (configuration: includeFaces, displayUsingSystemFont, filteredTraits, filteredLanguages; selectedFontDescriptor; delegate didPick/didCancel) with a searchable <ui-font-picker> list. Gap: the web cannot enumerate installed fonts, so `families` defaults to a fixed list and filteredLanguages/includeFaces are stored but do not filter; the visuals are not measured against UIKit (no PNG score). Files: src/components/organisms/system-picker-views.ts, test/system.test.ts (in `npm test`), stories/components/System.stories.ts. npm test, typecheck, projects:test and projects:check-css pass. No visual probe or PNG score: this is OS UI / non-visual API, so there is no UIKit snapshot to diff. Worktree: main checkout (uncommitted).
- **claude** (2026-12-01T02:14:06.000Z): Not measurable on UIKit by a probe: font picker (out-of-process); no value is readable through public API in this runtime, so constants in this card remain estimates/documented behaviour (see harness/behaviour-constants-2.json notMeasurable).

- **claude** (2026-12-01T03:26:37.000Z): The previous note (out-of-process, not measurable) was wrong: UIFontPickerViewController embedded as a child view controller renders in-process after a 3 s wait and drawHierarchy captures it (first light pass was blank without the wait). First score 90.95/41.57 (the kit's own list). Rebuilt <ui-font-picker> after the UIKit image: 36 pt search field with microphone, letter section headers, inset-grouped rows 44.33 pt with the family drawn in its own font; default families are now UIFont.familyNames from the iOS 18 probe. Result 99.27 light / 99.27 dark, strict 1.84/1.82 percent. Remaining diff is text only: the same family names are drawn with macOS fonts in WebKit versus the iOS builds, so per-row baselines differ by up to 3 pt for some families (Al Nile), and Apple Color Emoji's wide space glyph spreads its row. Not modelled: the list's transient scroll indicator, includeFaces drill-down visuals. Files: src/components/organisms/system-picker-views.ts. Regression: full WebKit capture and compare of all 134 fixtures (268 light/dark pairs) vs the f4 summary, zero capture errors after retries, no pair rose more than 0.05 pts. typecheck, npm test, projects:test (75 pass) and projects:check-css pass. Probe fixtures added in probe/Sources/Probe.swift and harness/fixtures.json (kinds tableViewController, collectionViewController, colorPickerController, fontPickerController), web side in harness/web/render.ts. Uncommitted in the main checkout.
- **claude** (2026-12-01T03:54:27.000Z): Raised 99.27/99.27 to 99.78 light / 99.79 dark. Measured per-row text ink boxes (UIKit vs WebKit evidence) instead of guessing; causes: (1) Al Nile ink 4 pt and Arial Hebrew 3 pt higher in WebKit (macOS face sits on a different baseline inside the 22 pt line box): per-family baseline shift (`baselineShift` map, relative-positioned span) now aligns ink top/bottom to 0-1 px; (2) Apple Color Emoji row: the family has no Latin glyphs, UIKit draws the name in the system font, WebKit spread it with the emoji space glyph and was 21 px too wide: row now uses the system font with letter-spacing -0.41px (SF tracking), ink width matches to 1 px; (3) whole list was 1 px right and every text row 2 px wider: row/separator inset 20.67 -> 20.33 pt, section header inset and 1 pt vertical placement corrected. Rows keep 44.33 pt (no change to the ceil rule). Remaining diff: 1 px glyph-fringe AA in Academy Engraved LET and the search placeholder colour/AA (search field is another file). Looked at UIKit/Web/Diff in light and dark: rows aligned, no visible defect left. Regression: full WebKit capture (retried past renderFixture errors from concurrent edits, zero errors in the merged set) and compare vs f5-report/summary.json: 294 pixel pairs, none rose more than 0.05 pts. typecheck, projects:test (75 pass), projects:check-css pass. Files: src/components/organisms/system-picker-views.ts. Uncommitted in the main checkout; card left in-progress.
- **claude** (2026-12-01T03:55:09.000Z): To Human Review (slightly off, agent review pass after opening UIKit | Web | Diff light and dark; typecheck, projects:test, check-css green; 294-pair compare: no rise over 0.05). 99.78% / 99.79%, up from 99.27%. Off: the search field's placeholder is lighter than UIKit's (search-bar file), 1 px fringes on Academy Engraved LET, and the font families that are iOS-only fall back to macOS faces in WebKit (per-family baseline shifts added for Al Nile and Arial Hebrew; Apple Color Emoji row now drawn in the system font like UIKit).
