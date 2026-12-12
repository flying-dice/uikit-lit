# uikit-lit

UIKit for the web: Lit web components that implement UIKit's API with UIKit naming and semantics. Each component is measured against real UIKit by PNG diff.

## Where things are
- `src/`: the kit.
- `harness/`: the UIKit probe. Each fixture renders a component in UIKit and in the kit and compares them; it's the main yardstick. Add a fixture for each component and configuration you build. `probe/Sources/` holds the Swift side (`Probe.swift`, `Behaviour*.swift`).
- `test/`: unit tests for behaviour that has no pixels (`npm test`). `harness/behaviour-constants*.json` records which thresholds were measured on UIKit, documented, or estimated.
- `boards/uikit-parity/`: a RepoDoc board with one card per UIKit API, flowing Backlog → In Progress → Review → Human Review → Done (`.config.json`; see `.claude/skills/repodoc-workflow`). Human Review is reachable only once the mechanical checks (tests, a PNG diff ≥ 99.5% in light and dark, and a Storybook story with demo usage) and the agent review of the images all pass; the board refuses the move otherwise, from any column. Done has no `approved-by` field gate. Each card's `## Comments` journal is the only work log: one entry per fix, with its cause and measured result.
- `examples/`: apps that exercise the kit (the simulator, and a Projects app with a Swift twin and full-screen parity capture). They're test vehicles, not the product.

## Scope
- **In:** light and dark appearance.
- **Out:** variable text and accessibility display settings (Dynamic Type, Bold Text, Increase Contrast).

## How we work
- The main session coordinates. Narrow Sonnet workers (medium effort) each take one repodoc work item, on distinct kit files.
- Parity is measured only by PNG diff: pixelmatch similarity per card (`node boards/uikit-parity/score.mjs`), with the diff image on the card. No position, anchor or Δ pt numbers.
- Look at the images to ensure alignment correctly. pixelmatch (threshold 0.1) hides smooth ~15-level differences and 1 px lines, so also check the strict diff: the share of pixels where any channel differs by more than 24.
- Basically perfect = ≥ 99.9% in light and dark, strict diff about 0.25% or less, the UIKit, Web and Diff images looked at, no visible defect, no fixture up more than 0.05 points. The coordinator moves those to Done. Anything slightly off goes to Human Review with the defect named in the journal; the human decides from UIKit | Web | Diff sheets.
- Behaviour-only cards (gestures, haptics, animators, scenes) have no visible output, so no PNG score and no way through the Human Review gate. They carry tests, a story, and a journal saying which constants are measured, documented or estimated.
- Re-read a card before picking it up: other sessions, such as one answering a RepoDoc comment through Remote Control, may be working the same board. Journal with the real time (`date -u`).

## Evidence
- Each card has its own pair in `boards/uikit-parity/evidence/<card>/`: `swift.png` (UIKit) and `web.png` (kit), plus `swift-dark.png` and `web-dark.png`. `score.mjs` writes `diff.png` and `diff-dark.png`, sets `similarity` and `similarity-dark`, and puts the images in the card (the card needs `swift-image` and `web-image` fields). RepoDoc shows them from repodoc `a7e2734` on.
- A pair shows only its card's component, at the same size and framed on the same rect. Use the probe fixture if there is one (pad the web shot back by the fixture's `clipPad` from `geometry.json`); otherwise crop the app-state shot. A full screen hides a broken component: 99.5% of an iPhone screen is about 16,000 wrong pixels. Many old low scores were misframed evidence, not kit defects: check framing first.
- Score against the board's images, not a worker's own crop. Never move a card on a number alone: open UIKit, Web and Diff first. A wrongly coloured row can still score 99.7%.
- Captures from the main checkout load the local `apple-assets` (real SF symbols and fonts), so board scores are measured with real outlines; the open stand-ins that ship score slightly differently. Journal both when a card's remaining diff is a symbol.

## Sources
- UIKit fixture snapshots, light and dark: `probe-out/{phone,pad}/snapshots/`. Regenerate them with `harness/probe-local.sh probe-out probe` (needs Xcode and an iOS 18 runtime); `PROBE_ONLY=<id prefixes>` runs a subset. Workers sharing the `probe-phone` simulator shut each other down: use a dedicated simulator. Merge only new snapshots into `probe-out`; never wipe it. OS UI in the keyboard window or out of process is captured with a whole-screen snapshot (`UIScreen.snapshotView`) after a ~3 s wait.
- Kit fixture snapshots: `npx tsx harness/capture-web.ts --browser webkit --out <dir>` (never `--help`, it runs a full capture). The board's evidence is WebKit, and the default (production bundle) and `--dev` renders are pixel-identical (checked on all 344 fixture images; both wait for the SF faces and fail loudly if they are not registered), so either mode may be used for card evidence; use the default when other sessions are editing `src/`. Diff every fixture with `npx tsx harness/compare.ts --uikit probe-out --web <dir> --report <dir>`. A full capture can fail with `renderFixture is not a function` while other sessions edit `src/` (Vite reloads): re-run until there are no errors. Don't `--only` into a full-capture directory (it overwrites `geometry.json`).
- Regression gate: `npm run regress` captures every fixture from a production bundle (so edits to `src/` mid-run can't reload the page; failed fixtures are retried, capture errors fail the run) and checks mismatch against the pinned `harness/baseline.json` with `compare.ts`'s pixel logic (`harness/pixel-diff.ts`). A rise over 0.05 points is re-measured alone 3 times (median) before it fails (exit 1); it also prints `strict` and `drift`. After an accepted change, `npm run regress -- --update` rewrites the baseline (use it only from a clean run); `--all` lists every fixture.
- App states:
  - UIKit shots are in `examples/projects/parity/uikit/<iphone|ipad>/<light|dark>-default/`.
  - Board evidence for app states must be WebKit (`capture-wk.ts` against a Vite dev server on a port, e.g. `npm run --prefix examples/simulator dev -- --port 5320`), never Chromium `capture.ts`. App states are not bundled; the fixture-capture bundle/dev equivalence above does not apply to them.
  - For web, use WebKit: `VH=1599 ALIGN=1 npx tsx examples/projects/parity/web/capture-wk.ts …` (writes `web/wk/`; `ALIGN=1` puts the window on whole pixels, without it text and separators land 1 px off; `BLUR=1` applies backdrop-filters, because WebKit `page.screenshot()` drops `backdrop-filter`). `capture.ts` is Chromium and its text anti-aliasing differs from UIKit's.
  - Read the pixel `mismatch` in `examples/projects/parity/report.json`, then `git checkout` that file.
- Materials: split a blur material into a tint layer plus a separate blur layer, so WebKit screenshots paint the fill.

## Worker briefs
- **Worktree setup:**
  - Symlink `node_modules` and `examples/simulator/node_modules` from the main checkout.
  - Copy `apple-assets` with `cp -R`. With a symlink, Vite serves fallback fonts, so check that `grep -c "outside of Vite"` on the Vite log is 0. Never write through a symlinked `src`.
  - Copy the UIKit parity shots.
  - Give each worker its own Vite port: `cd examples/simulator && npx vite --port <n> --strictPort`.
- **Done means:**
  - the card's pair meets its target against the board's `swift.png`;
  - no harness fixture or app state rises more than 0.05 points in pixel mismatch (alert fixtures flicker 0.01–0.08 between identical runs: re-measure them alone);
  - `npm run typecheck`, `npm test`, `npm run projects:test` and `npm run projects:check-css` pass;
  - the images have been looked at;
  - a Storybook story demos the component's usage, with a live example and the code to use it, and the card's `story` field names it;
  - one journal entry is on the card.
- Fixes stay uncommitted in `.claude/worktrees/agent-*` (or the main checkout) until the user says to commit. The card's journal names where.

## Rules
- Commit only when asked, as `fd-shockwave-bot <shockwave@flying-dice.com>`. Push only when CI is idle.
- Never commit `apple-assets/` (real SF fonts and symbols), `probe-out/`, `boards/uikit-parity/evidence/`, parity PNGs, `.claude/worktrees/` or `node_modules`. The committed kit uses open stand-ins.
- No functional keyboard. The window reserves the keyboard's height and draws a non-interactive skeleton.
- No app CSS (`npm run projects:check-css`). Fix the kit instead.

## Before you push: run CI locally
Run `npm run ci` before every push. The GitHub workflows call the same `scripts/ci.py`, so it runs exactly what CI runs: the Projects (web) check, then the Storybook build, cheapest step first, stopping at the first failure. It ends with a “Ran locally” summary: the commit, then each step as pass, FAIL or skipped with the reason. `npm run ci -- --job check` or `--job storybook` runs one job. The UIKit probe (`probe.yml`) needs Xcode and iOS simulators, so it runs only on GitHub.
- **On Windows**, the host run covers install, typechecks, tests and the Storybook build. Run the Linux browser tests (Chromium **and** WebKit, as CI does) in WSL 2. Use a clone in the Linux file system (`git clone -c core.autocrlf=input <url> ~/src/uikit-lit`) so files keep LF line endings: a CRLF checkout breaks scripts with `bash\r`. If WSL lacks Playwright’s system libraries and you can’t install them with sudo, run `npm run ci -- --docker`. The browser tests then run in the official Playwright image that matches the locked `playwright-core`.
- **Push once.** If CI still fails, reproduce the failure locally before you fix it. Don’t debug by pushing.
- **A red push holds the deployment.** The apps pin the Kit by commit. The hourly vos-dev updater installs an app’s GitHub release only if the tag’s commit is the app’s `main` HEAD and push CI for `release.yml` and `browser.yml` succeeded on it. Svelte apps also need the built release assets. So a red push means the deployment doesn’t update.
- **Declare the CI environment once.** Node is in `.nvmrc`, Python (which runs `scripts/ci.py`) in `.python-version`, and the browser engine in `package-lock.json`. The workflows keep only triggers, permissions, secrets, artifacts and the Pages deployment.
- **Boy-scout.** Process fixes a change runs into, such as a flaky step, a missing pin or a stale instruction, stay in that change.
