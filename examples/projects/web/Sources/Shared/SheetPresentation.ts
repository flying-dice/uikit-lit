import { UINavigationController, type UIBarButtonItem, type UIViewController, type UITabBarController } from 'uikit-lit';

/**
 * Presentation defaults (§4.1.5).
 * - Editors and Settings: a `UINavigationController` root, `.pageSheet` with `[.large()]` in
 *   compact, `.formSheet` (system size) in regular.
 * - Pickers: `.popover` (340 × 480) anchored to a view or bar item in regular; in compact the
 *   popover adapts to a sheet with `[.medium(), .large()]` and a grabber.
 */
export abstract class SheetPresentation {
  static present(root: UIViewController, options: {
    from: UIViewController | UITabBarController; prefersLargeTitles?: boolean; compactDetents?: string[];
  }): UINavigationController {
    const presenter = options.from;
    const compactDetents = options.compactDetents ?? ['large'];
    const navigationController = new UINavigationController(root);
    navigationController.navigationBar.prefersLargeTitles = options.prefersLargeTitles ?? false;
    if (presenter.traitCollection.horizontalSizeClass === 'regular') {
      navigationController.modalPresentationStyle = 'formSheet';
    } else {
      navigationController.modalPresentationStyle = 'pageSheet';
      navigationController.sheetPresentationController.detents = compactDetents;
      // Medium-detent sheets (Move Page) show a grabber.
      navigationController.sheetPresentationController.prefersGrabberVisible = compactDetents.length > 1;
    }
    void presenter.present(navigationController, true);
    return navigationController;
  }

  static presentPicker(root: UIViewController, options: { from: UIViewController; sourceView?: HTMLElement | null; sourceItem?: UIBarButtonItem | null }): UINavigationController {
    const presenter = options.from;
    const sourceView = options.sourceView ?? null;
    const navigationController = new UINavigationController(root);
    navigationController.modalPresentationStyle = 'popover';
    navigationController.preferredContentSize = { width: 340, height: 480 };
    const popover = navigationController.popoverPresentationController;
    if (options.sourceItem) {
      popover.sourceItem = options.sourceItem;
    } else {
      popover.sourceView = sourceView ?? presenter.view;
      if (!sourceView) {
        const bounds = presenter.view.bounds;
        popover.sourceRect = { origin: { x: bounds.size.width / 2, y: bounds.size.height / 2 }, size: { width: 0, height: 0 } };
      }
    }
    const sheet = popover.adaptiveSheetPresentationController;
    sheet.detents = ['medium', 'large'];
    sheet.prefersGrabberVisible = true;
    sheet.prefersScrollingExpandsWhenScrolledToEdge = true;
    void presenter.present(navigationController, true);
    return navigationController;
  }
}
