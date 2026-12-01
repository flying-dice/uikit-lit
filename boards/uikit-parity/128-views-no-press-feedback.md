---
column: in-progress
labels: [skills-adoption]
updatedAt: 2026-12-02T00:30:00.000Z
kit: "src/foundation/view.ts"
---
# Views have no browser press feedback

Holding a UIKit view neither selects its text nor opens the link / image callout; only text meant to be selected (fields, a selectable UITextView) is.

## Checklist

- [ ] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-12-02T00:30:00.000Z): Gap found in VOS Skills on a real iPhone ("when I touch many of the components they highlight, like an action hold with no context"): bar button titles, nav titles and other labels were selectable (computed user-select auto / text), so a long press selected text, and nothing set -webkit-touch-callout. UIView.baseStyles now sets -webkit-touch-callout: none and user-select: none on every view; inputs, textareas and contenteditable (and UITextField's input and UITextView's selectable text) set user-select: text, so typing and selection in fields work as before.
