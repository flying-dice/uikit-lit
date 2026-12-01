---
column: in-progress
labels: [skills-adoption]
updatedAt: 2026-12-01T18:40:00.000Z
kit: "package.json"
---
# Installing the kit from git

A consumer installs the kit with `bun add github:flying-dice/uikit-lit` (the package is not on npm). `dist/` is built,
not committed, so a git install carries only the sources.

## Checklist

- [ ] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-12-01T18:40:00.000Z): Gap found adopting the kit in VOS Skills (branch `skills-adoption`): `bun add github:flying-dice/uikit-lit` installs 7ea9dff with no `dist/`, so `main`, `module` and every `exports` entry pointed at missing files; bun does not run a git dependency's build scripts unless the consumer trusts it, and a `prepare` build would need the kit's dev dependencies (tsc 7) in every consumer. Smallest fix: each `exports` entry lists a `source` condition first (`./src/index.ts`, `./src/foundation/index.ts`, `./src/tokens/index.ts`), which a bundler asks for (`resolve.conditions: ['source', …]` in Vite, `customConditions: ["source"]` in TypeScript); consumers of a built package are unchanged (`types` / `default` still point at `dist/`). The sources compile with the shipped tsconfig.json (`useDefineForClassFields: false`), and the fonts load through `new URL(…, import.meta.url)`. README "Install & use" says so. Verified: the Skills page builds and type-checks against the kit's sources this way. Not pushed: a fresh `bun add github:flying-dice/uikit-lit` gets this only once the branch reaches GitHub.
- **claude** (2026-12-01T18:41:27.000Z): Open fallback fonts in a production bundle (branch `skills-adoption`): the faces register as a side effect of foundation/system-fonts.ts, which only foundation/index.ts re-exports and package.json did not list in sideEffects, so a tree-shaken production build (Vite / rolldown, the VOS Skills page) dropped the module and rendered every label in system-ui instead of the fitted fallback; dev servers, Storybook and the harness (which registers the Apple fonts) never showed it. foundation/view.ts, which every component loads, now imports it, and both its src and dist paths are listed in sideEffects. Checked: the built Skills page in the sandboxed frame registers the seven faces and loads UIKit Text from its own origin under the host CSP font-src self.
