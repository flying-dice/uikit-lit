import { UINavigationController, type UIViewController, type UITabBarController } from 'uikit-lit';

/**
 * Presentation defaults for editors and Settings (§4.1.5): a `UINavigationController` root,
 * `.pageSheet` with `[.large()]` in compact, `.formSheet` (system size) in regular.
 */
export abstract class SheetPresentation {
  static present(root: UIViewController, options: { from: UIViewController | UITabBarController; prefersLargeTitles?: boolean }): UINavigationController {
    const presenter = options.from;
    const navigationController = new UINavigationController(root);
    navigationController.navigationBar.prefersLargeTitles = options.prefersLargeTitles ?? false;
    if (presenter.traitCollection.horizontalSizeClass === 'regular') {
      navigationController.modalPresentationStyle = 'formSheet';
    } else {
      navigationController.modalPresentationStyle = 'pageSheet';
      navigationController.sheetPresentationController.detents = ['large'];
    }
    void presenter.present(navigationController, true);
    return navigationController;
  }
}
