---
column: in-progress
labels: [skills-adoption]
updatedAt: 2026-12-01T17:49:20.000Z
kit: "src/components/templates/window.ts"
---
# UIWindow as the page's own window

An app that is a web page (VOS Skills, framed by its host) shows its root view controller in a `<ui-window>` that is
the page's screen, not a simulated device: full viewport, the page's safe areas, no kit-drawn status bar or home
indicator.

## Checklist

- [ ] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-12-01T17:49:20.000Z): Gap found adopting the kit in VOS Skills (branch `skills-adoption`): a `<ui-window>` without `device` sized to its container, so a page needed CSS of its own to make it fill the viewport (the app may write none). Fix: a window with no device that is a child of `<body>` sets the `screen` attribute and fills the viewport (`position: fixed; inset: 0`), reports zero safe-area insets for layout and exposes `--ui-safe-area-*` as `env(safe-area-inset-*, 0px)`, so it draws no status bar or home indicator. Windows with a device or inside another element are unchanged (no gallery, story or harness puts a window directly in `<body>`). Behaviour only, no PNG pair: the Skills page is its test vehicle (headless overflow and sandbox checks in neoc `apps/skills/ui/`).
- **claude** (2026-12-01T18:15:53.000Z): Page window and the keyboard (same gap): a focused field in the page window reserved the simulated keyboard (405.5 pt on a pad-idiom window in portrait), pushing the VOS Skills form sheet off the top and shrinking the editor to the keyboard guide. The page window now reserves none: the browser's own keyboard, where there is one, resizes the page itself. Device windows keep the skeleton keyboard.
