# uikit-lit

A mechanical port of **UIKit (iOS / iPadOS 18)** to [Lit](https://lit.dev) web components.

* **API surface** mirrors the iOS 18.6 SDK UIKit headers — class, property and enum-case names are UIKit's (`<ui-button configuration="filled" button-size="large">`, `<ui-collection-view list-appearance="insetGrouped">`, `<ui-split-view-controller split-style="tripleColumn">`).
* **Values** (colors, Dynamic Type, metrics, materials, corner curves) come from a **UIKit runtime probe** (`probe/`) that instantiates the real components in iOS 18 simulators and dumps them. Until a probe run lands, provisional values from Apple's published tables are used and every one is tagged with its provenance (`metricsProvenance()`).
* **Verification**: `harness/` renders the same fixtures with uikit-lit in WebKit and diffs geometry and pixels against the UIKit dump.

See `docs/` (coming) for the component map. Work in progress.
