---
column: in-progress
labels: [skills-adoption]
updatedAt: 2026-12-02T00:30:00.000Z
kit: "src/components/organisms/menu.ts"
---
# Menu rows hover only with a hovering pointer

On touch, :hover sticks to the last element tapped.

## Checklist

- [ ] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-12-02T00:30:00.000Z): Found while checking VOS Skills touch feedback: the menu's row:hover was the kit's only :hover rule outside @media (hover: hover); it is now inside it, :active unchanged.
