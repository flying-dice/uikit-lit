---
column: in-progress
labels: [skills-adoption]
updatedAt: 2026-12-01T23:35:00.000Z
kit: "src/components/templates/window.ts"
---
# The page's own window turns off iOS text autosizing

UIKit text is the size its font says. iOS Safari's text autosizing (`-webkit-text-size-adjust: auto`, the default) inflates blocks of text inside an iframe and on rotation.

## Checklist

- [ ] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-12-01T23:35:00.000Z): Gap found in VOS Skills on a real iPhone ("a lot of the text is huge"): the app runs in the host's sandboxed iframe, the page has no CSS of its own, and nothing set `text-size-adjust`, so iOS autosized its paragraphs and rows. The Framework7 page it replaced set `-webkit-text-size-adjust: 100%` on `html`. The page's own window (`[screen]`) now sets `-webkit-text-size-adjust` and `text-size-adjust` to 100% on the document element; the property inherits into every shadow tree. A window with a device (a simulated screen in a page) leaves the document alone. Headless WebKit on macOS does not autosize, so the before is unverified there; the computed value is asserted in VOS Skills' UI tests.
