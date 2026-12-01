---
column: in-progress
labels: [skills-adoption]
updatedAt: 2026-12-01T23:30:00.000Z
kit: "src/components/atoms/label.ts"
---
# No "ResizeObserver loop" errors from the kit's own observers

An observer callback never changes the size of an element it observes in the same frame.

## Checklist

- [ ] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-12-01T23:30:00.000Z): Gap found in VOS Skills: the host showed "Skills ran into a problem — ResizeObserver loop completed with undelivered notifications" (a window `error` event) when a skill with long Markdown opened. UILabel's multi-line block fit (the bottom margin that rounds the label's height to whole device pixels) ran inside its own ResizeObserver callback and changed the observed label's height, so the observer had a new notification at the same depth in the same frame. Reproduced in Chromium and WebKit (1–3 errors per page); the fit now runs on the next animation frame. It is idempotent, so the resize it causes refits to the same margin and stops. After: 0 errors through load, 320–1440 resizes across both split breakpoints, Preview/Source, the editor, a sheet and an alert.
