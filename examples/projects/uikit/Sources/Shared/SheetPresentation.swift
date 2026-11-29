import UIKit

/// Presentation defaults (§4.1.5).
/// - Editors and Settings: a `UINavigationController` root, `.pageSheet` with `[.large()]` in
///   compact, `.formSheet` (system size) in regular.
/// - Pickers: `.popover` (340 × 480) anchored to a view or bar item in regular; in compact the
///   popover adapts to a sheet with `[.medium(), .large()]` and a grabber.
@MainActor
enum SheetPresentation {
    @discardableResult
    static func present(_ root: UIViewController, from presenter: UIViewController, prefersLargeTitles: Bool = false,
                        compactDetents: [UISheetPresentationController.Detent] = [.large()]) -> UINavigationController {
        let navigationController = UINavigationController(rootViewController: root)
        navigationController.navigationBar.prefersLargeTitles = prefersLargeTitles
        if presenter.traitCollection.horizontalSizeClass == .regular {
            navigationController.modalPresentationStyle = .formSheet
        } else {
            navigationController.modalPresentationStyle = .pageSheet
            navigationController.sheetPresentationController?.detents = compactDetents
            // Medium-detent sheets (Move Page) show a grabber.
            navigationController.sheetPresentationController?.prefersGrabberVisible = compactDetents.count > 1
        }
        presenter.present(navigationController, animated: true)
        return navigationController
    }

    @discardableResult
    static func presentPicker(_ root: UIViewController, from presenter: UIViewController,
                              sourceView: UIView? = nil, sourceItem: UIBarButtonItem? = nil) -> UINavigationController {
        let navigationController = UINavigationController(rootViewController: root)
        navigationController.modalPresentationStyle = .popover
        navigationController.preferredContentSize = CGSize(width: 340, height: 480)
        if let popover = navigationController.popoverPresentationController {
            if let sourceItem {
                popover.sourceItem = sourceItem
            } else {
                popover.sourceView = sourceView ?? presenter.view
                if sourceView == nil { popover.sourceRect = CGRect(x: presenter.view.bounds.midX, y: presenter.view.bounds.midY, width: 0, height: 0) }
            }
            let sheet = popover.adaptiveSheetPresentationController
            sheet.detents = [.medium(), .large()]
            sheet.prefersGrabberVisible = true
            sheet.prefersScrollingExpandsWhenScrolledToEdge = true
        }
        presenter.present(navigationController, animated: true)
        return navigationController
    }
}
