---
column: in-progress
labels: [skills-adoption]
updatedAt: 2026-12-01T22:10:00.000Z
kit: "src/components/atoms/button.ts"
---
# UIButton.Configuration.titleLineBreakMode in a narrow button

A configuration button narrower than its title cuts the title (byTruncatingTail) inside the button.

## Checklist

- [ ] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-12-01T22:10:00.000Z): Gap found in the VOS Skills overflow check (393 and 320 pt phones): a gray capsule tag chip (`UIButton.Configuration.gray()`, small) holding an 84-character tag shrank with its row, but its title, centred in the flex column of titles, kept its full width and spilled 110 pt past the button on both sides, widening the list. Titles now have `max-width: 100%`, so they shrink with the button and end in an ellipsis as UIKit's byTruncatingTail does. Buttons that fit are unchanged (the title is never wider than its natural width).
