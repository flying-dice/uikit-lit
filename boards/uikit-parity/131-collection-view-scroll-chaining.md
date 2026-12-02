---
column: in-progress
labels: [skills-adoption]
updatedAt: 2026-12-02T09:00:00.000Z
kit: "src/components/templates/view-controller.ts"
---
# A drag that starts on a controller's collection view scrolls the controller

A collection view added to a view controller's view grows with its content inside the controller's scroller, which does the scrolling; a drag that starts on any of its rows must scroll it.

## Checklist

- [ ] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-12-02T09:00:00.000Z): Gap found in VOS Skills on a real iPhone ("I can't scroll on these notes"): the collection view is a scroll container with `overscroll-behavior: contain` (right when it scrolls itself), but in a view controller it is laid out at its content height inside the controller's `.scroller`, so it never scrolls, and contain kept the gesture from chaining to `.scroller`. Reproduced in mobile Chromium with CDP touch scroll gestures (`Input.synthesizeScrollGesture`): no drag scrolled the skill screen or the skills list, wherever it started. The slotted collection view now has `overscroll-behavior: auto`; every drag scrolls. A collection view that scrolls itself still scrolls; at its edge the gesture chains to the controller's scroller, which has nothing more to scroll.
