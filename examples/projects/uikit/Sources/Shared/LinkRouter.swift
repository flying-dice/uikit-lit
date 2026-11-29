import UIKit

/// Internal links (§3.5): `projects://issue/MOB-4` and `projects://page/<uuid>`. A link pushes its
/// destination onto the current stack, even across projects; other URLs keep the system action.
@MainActor
enum LinkRouter {
    /// The screen an internal link opens, or `nil` for other URLs and missing items.
    static func destination(for url: URL, store: Store) -> UIViewController? {
        guard url.scheme == MarkdownRenderer.issueLinkScheme else { return nil }
        switch url.host {
        case "issue":
            return store.issue(withKey: url.lastPathComponent).map { IssueDetailViewController(issueID: $0.id) }
        case "page":
            return UUID(uuidString: url.lastPathComponent).flatMap(store.page).map { PageViewController(pageID: $0.id) }
        default:
            return nil
        }
    }

    /// `textView(_:primaryActionFor:defaultAction:)`: internal links push, others open in Safari.
    static func primaryAction(for textItem: UITextItem, defaultAction: UIAction, store: Store,
                              navigationController: UINavigationController?) -> UIAction? {
        guard case .link(let url) = textItem.content, let destination = destination(for: url, store: store) else { return defaultAction }
        return UIAction { [weak navigationController] _ in
            navigationController?.pushViewController(destination, animated: true)
        }
    }

    /// `textView(_:menuConfigurationFor:defaultMenu:)`: an issue link previews the issue and offers
    /// **Open**; a page link offers **Open**. URLs keep the system menu.
    static func menuConfiguration(for textItem: UITextItem, defaultMenu: UIMenu, store: Store,
                                  navigationController: UINavigationController?) -> UITextItem.MenuConfiguration? {
        guard case .link(let url) = textItem.content, let destination = destination(for: url, store: store) else {
            return UITextItem.MenuConfiguration(menu: defaultMenu)
        }
        let open = UIAction(title: "Open", image: UIImage(systemName: "arrow.right.circle")) { [weak navigationController] _ in
            navigationController?.pushViewController(destination, animated: true)
        }
        var preview: UITextItem.MenuConfiguration.Preview = .default
        if let detail = destination as? IssueDetailViewController {
            let previewController = IssuePreviewViewController(issueID: detail.issueID)
            previewController.loadViewIfNeeded()
            previewController.view.frame = CGRect(origin: .zero, size: previewController.preferredContentSize)
            preview = .view(previewController.view)
        }
        return UITextItem.MenuConfiguration(preview: preview, menu: UIMenu(children: [open]))
    }
}
