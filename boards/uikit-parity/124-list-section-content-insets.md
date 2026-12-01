---
column: in-progress
labels: [skills-adoption]
updatedAt: 2026-12-01T21:30:00.000Z
kit: "src/components/organisms/compositional-layout.ts"
---
# NSCollectionLayoutSection.list contentInsets

A list section's `contentInsets` set by the app (`section.contentInsets.bottom = 0`, the VOS Skills reference's
segmented-control section) take the place of the default spacing before the next section.

## Checklist

- [ ] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-12-01T21:30:00.000Z): Gap found comparing VOS Skills with its UIKit reference (iPhone 16 Pro and iPad Pro 13" dumps): the reference sets `contentInsets.bottom = 0` on the section holding its Preview / Source switch, so the Properties header follows it directly; the kit ignored a list section's contentInsets for vertical spacing and kept the 17.5 pt grouped header spacing, which put everything below the switch about 19.5 pt low (Name at y 246.8 against 225 in the dump). NSCollectionLayoutSection now records when the app sets contentInsets (list() keeps its own defaults unmarked), and a following inset-grouped section with a header starts that bottom inset below it instead. Measured after: Name 229.2 against 225, checklist.md 496.0 against 493.7, "Code review" 633.9 against 632.3; phone-main pixel mismatch 6.23% → 3.38% (light). Sections whose insets the app does not set are unchanged. EST: UIKit's own default bottom inset is not probed; only the explicit value is honoured.
