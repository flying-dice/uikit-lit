import UIKit

/// Presentation defaults for editors and Settings (§4.1.5): a `UINavigationController` root,
/// `.pageSheet` with `[.large()]` in compact, `.formSheet` (system size) in regular.
@MainActor
enum SheetPresentation {
    @discardableResult
    static func present(_ root: UIViewController, from presenter: UIViewController, prefersLargeTitles: Bool = false) -> UINavigationController {
        let navigationController = UINavigationController(rootViewController: root)
        navigationController.navigationBar.prefersLargeTitles = prefersLargeTitles
        if presenter.traitCollection.horizontalSizeClass == .regular {
            navigationController.modalPresentationStyle = .formSheet
        } else {
            navigationController.modalPresentationStyle = .pageSheet
            navigationController.sheetPresentationController?.detents = [.large()]
        }
        presenter.present(navigationController, animated: true)
        return navigationController
    }
}
