---
column: in-progress
labels: [collections]
story: "Components/Navigation extras: SpringLoadingAndMultiSelect"
updatedAt: 2026-11-30T23:46:46.000Z
---
# Spring loading, multiple-selection pan

Deferred by DESIGN.md §0 (CATALOG: §0). Used in: PT, BL


## Checklist

- [ ] Estimate: spring-loading activation delay (650 ms), multi-select pan thresholds (not readable on UIKit)

## Comments

- **claude** (2026-11-30T23:43:47.000Z): Claimed from Deferred to In Progress by the backlog worker. Searched src/, harness/, test/, stories/ first: nothing built. Plan: logic model in new kit files plus tests and a story.
- **claude** (2026-11-30T23:46:46.000Z): Built UISpringLoadedInteraction (pending / activated state, behavior.shouldAllow, effect, injectable timer, 650 ms delay, cancel on exit, restart on new target) and UIMultipleSelectionInteraction (shouldBegin, didBegin, inclusive range either direction, didEnd) in src/foundation/spring-loading.ts:1-110. Tests pass with a fake timer. Not wired to the collection-view element (collection-view.ts is outside this worker's files) and the 650 ms delay is an estimate, not measured on UIKit. Behaviour only, no PNG score. Story Components/Navigation extras.
- **claude** (2026-12-01T02:14:06.000Z): UIKit measurement attempted (probe/Sources/Behaviour2.swift). UISpringLoadedInteraction: public API exposes only activationHandler and a behavior/effect; there is no delay property and the interaction adds no gesture recognizer to its view (measured: 0 recognizers), the delay lives inside the drag session, so the 650 ms activation delay stays an ESTIMATE (not measurable without private API). UIMultipleSelectionInteraction is not public API: UIKit's multi-select pan is built into UITableView (editing, allowsMultipleSelectionDuringEditing) and UICollectionView (allowsMultipleSelection) as a UIMultiSelectInteraction with a two-finger UIPanGestureRecognizer (minimumNumberOfTouches 2, maximumNumberOfTouches 2) beside a _UIMultiSelectOneFingerPanGesture (1 touch); the kit's two-finger semantics match that structure, thresholds inside the pan are not readable. Facts asserted in test/effects.test.ts from harness/behaviour-constants-2.json. No kit file changed. Provenance: structure measured on UIKit; delay estimate.
