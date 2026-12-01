---
column: human-review
labels: [containers]
kit: "src/components/templates/view-controller.ts"
targets: "probe: none; states: issue-editor-new, project-editor-new, labels-picker, move-page"
swift-image: "boards/uikit-parity/evidence/011-uiviewcontroller-present-animated-dismis/swift.png"
web-image: "boards/uikit-parity/evidence/011-uiviewcontroller-present-animated-dismis/web.png"
similarity: 99.98
strict: 0.37
drift: 0.49
similarity-dark: 99.9
strict-dark: 0.45
drift-dark: 3.64
agent-review: pass
story: "stories/components/Presentation.stories.ts → PresentDismiss"
commit: "ba85b81"
updatedAt: 2026-12-01T09:09:27.000Z
---
# UIViewController.present(_:animated:) / dismiss(animated:)

UIViewController.present(_:animated:) / dismiss(animated:). `present(vc)` / `dismiss()` on view, navigation and tab bar controllers, configured by `modalPresentationStyle`, `sheetPresentationController`, `popoverPresentationController`, `isModalInPresentation`. `presentedViewController` / `presen...


| UIKit | Web | Diff |
|---|---|---|
| ![UIKit](evidence/011-uiviewcontroller-present-animated-dismis/swift.png) | ![Web](evidence/011-uiviewcontroller-present-animated-dismis/web.png) | ![Diff](evidence/011-uiviewcontroller-present-animated-dismis/diff.png) |
| ![UIKit dark](evidence/011-uiviewcontroller-present-animated-dismis/swift-dark.png) | ![Web dark](evidence/011-uiviewcontroller-present-animated-dismis/web-dark.png) | ![Diff dark](evidence/011-uiviewcontroller-present-animated-dismis/diff-dark.png) |


## Checklist

- [x] Storybook story with demo usage: a live example and the code to use it (set the `story` field)

## Comments

- **claude** (2026-11-30T09:41:33.000Z): Seeded from the latest regression check on main (ba85b81). Light Δ is the worst anchor over the listed states, an upper bound on this component's error; probe Δ measures it in isolation. Images: app state issue-editor-new. Kit class: src/components/templates/view-controller.ts:38.
- **claude** (2026-11-30T12:30:00.000Z): Moved close → built: the PNG diff is now the only parity check, and this card's light similarity is 74.17% (Close ≥ 95, Tight ≥ 99).
- **claude** (2026-11-30T21:37:30.000Z): Re-measured with WebKit app-state shots (VH=1599 ALIGN=1), cropped above the keyboard (the window draws only a skeleton, out of scope) to the issue-editor-new sheet: light 99.98% / dark 99.90%, strict (any channel >24) 0.37% / 0.45%. Old 74% was the keyboard (about 25% of the frame) plus Chromium AA, not a kit defect; project-editor-new crops to 99.98 / 99.91. Looked at UIKit, Web, Diff: sheet, nav bar, segmented control and text agree to glyph fringes. Open gap, not fixed (needs src/components/organisms/sheet.ts, not this card's file): labels-picker and move-page keep the presenting screen at full tint, while UIKit dims it (nav items, status/priority/type icons go grey) under a dimming sheet; `UIPresentedView.dimsPresentingTint` is only true for alerts. Added story PresentDismiss. No kit change in view-controller.ts, so no regression run was needed.
- **claude** (2026-11-30T21:53:30.000Z): Sheet now dims the presenting screen as UIKit does (src/components/organisms/sheet.ts). Causes: (1) UIPresentedView.dimsPresentingTint was only true for alerts, and its selector picked the simulator layer, not the app; the sheet now sets tintAdjustmentMode=dimmed on the app's outermost UIView under the presenting window content while it is presented and not at an undimmed detent, and restores it after; (2) the dimming view was 12% black in dark, but UIKit frames give about 29% on phones in dark (card 28 to 20) and 12% in light, now per appearance. Measured on the sheet crops (labels-picker, move-page; evidence/011 labels-picker-*.png, move-page-*.png): light 99.41/99.51 to 99.65/99.73, dark 97.88/98.24 to 99.39/99.44 (strict 1.21/0.84 to 0.87/0.51 light, 2.99/2.38 to 1.16/0.86 dark). issue-editor-new 99.98/99.90 and project-editor-new 99.98/99.91 unchanged. Fixture compare: sheet-large, sheet-medium, sheet-form (pad) and action-sheet stay at 0.00 to 0.03 pt mismatch, no fixture rose more than 0.05. Residual (not this file): UIKit also greys the cells' explicit imageProperties.tintColor icons (status, priority, type) under a dimming sheet, the web keeps them coloured (list-content-view.ts); and the dimmed tint itself is a neutral grey (about 147 light, 106 dark before dimming) where view.ts uses systemGray (142,142,147).
- **claude** (2026-11-30T22:10:00.000Z): Two window/view fixes, measured on iPhone 16 Pro WebKit app-state shots (labels-picker, move-page; crop to the top 1450 px, strict = any channel >24, before to after): labels-picker light 1.166 to 0.809%, dark 1.313 to 0.869%; move-page light 0.747 to 0.391%, dark 1.303 to 0.387%. (1) Dimmed tint (src/foundation/view.ts): was systemGray (142,142,147, a blue cast); now neutral grey rgb(147,147,147) light and rgb(106,106,106) dark before the dim layer (UIKit dark nav text 75 after dimming). (2) Status bar and home indicator (src/components/templates/window.ts): the iPhone clock was 15 pt at x 33 / centre y 27; UIKit's is 17 pt semibold, glyphs x 52.3-94.7, y 26.3-38.7, so now 17 pt, left pad 51, top pad 11; cellular symbol 14.7 pt (UIKit 19x12 pt), battery 19 pt (27 pt wide), gaps 3.8 px, right pad 33: all four glyph groups within 0.3 pt of UIKit. Home indicator was solid #fff/#000: UIKit's pill centre is 99 on white / 94 on grouped (light) and 47 on black (dark), so rgba(0,0,0,.6) light and rgba(255,255,255,.18) dark; iPhone width 144 pt (UIKit x 387-818 px) not 134. Full-screen backlog now 99.85% light / 99.70% dark (strict 0.44 / 0.61%). Guard fixtures (action-sheet-popover, alert-two/three-actions, sheet-large/medium, menu, list-plain, button, tab-bar): no rise in pixel mismatch (alert-two-actions light 0.02 to 0, tab-bar 2.1 to 0.9, rest unchanged). Still different: UIKit's battery outline is a dim grey (hierarchical symbol) and the indicator has a left-to-right luminance gradient. Worktree: main checkout, uncommitted.
- **claude** (2026-11-30T22:16:34.000Z): Dimmed tint: UIListContentView now draws an explicit imageProperties.tintColor in the dimmed neutral (--ui-tint) when the view's tintAdjustmentMode resolves to dimmed (list-content-view.ts). Move Page sheet, iPhone, crop y150: icons now grey as in UIKit; 99.92 light / 99.84 dark; labels picker 99.74 / 99.66. Still visible in labels-picker: the grey the kit uses (128) is darker than UIKit's (about 160) for the bookmark, status and priority glyphs, and the pop-up chevrons are darker too; UIKit appears to blend the dim layer over the symbol rather than substitute one neutral, so the neutral needs a probe to measure. Also the sheet's 'Offline Maps' caption is grey in the kit and black in UIKit (not this file).
- **claude** (2026-12-01T00:01:28.000Z): Worker 3 (list-content-view.ts, uncommitted). Dimmed explicit icon tints: measured the symbols on labels-picker after the dim layer: UIKit green (52,199,89) 167, red 143, blue 132 light; dark green 107, red 85, blue 78. Fit: UIKit greys the tint to its Rec. 601 luma, +48 levels in light, before the dim layer (post = 0.88 x luma + 42 light). UIListContentView now draws that (relative-colour rgb(from tint ...) in light-dark) instead of one neutral: kit now 168 / 144 / 131 light, 104 / 87 / 78 dark, against UIKit 167 / 143 / 132, 107 / 85 / 78. Move-page crop y150: 99.92 / 99.92, strict 0.22 / 0.21. Not in my files: (1) the pop-up chevrons on the labels picker are 121 in the kit vs 184 in UIKit (cell-accessory.ts / button.ts chevron colour under a dimmed tint); (2) the 'Offline Maps' caption is the navigation item's prompt (navigation-bar.ts line 82: color secondary-label); UIKit draws it black (label) in the move-page sheet, so the fix is `color: var(--ui-color-label)` there.
- **claude** (2026-12-01T00:21:42.000Z): To Human Review (slightly off, agent review pass; typecheck, projects:test and check-css green). 99.98% / 99.90% on the card's pair. Off: in the labels-picker and move-page crops the pop-up chevrons draw 121 vs UIKit 184 under a dimmed tint (cell-accessory/button colour), and the nav item's prompt caption ('Offline Maps') is secondary-label in the kit where UIKit draws it black in the move-page sheet (navigation-bar.ts line 82).
- **claude** (2026-12-01T18:14:19.000Z): A form sheet in a short window (branch `skills-adoption`): VOS Skills opens in a 980 x 640 window, and its New Skill form sheet (iPad sheetLargeHeight, far taller than 640) ran off the top. The form sheet now keeps inside the window: its height is at most the window height less the sheet inset above and below. EST: UIKit's own behaviour in a short window (Stage Manager) is not probed. Windows taller than the sheet are unchanged.
