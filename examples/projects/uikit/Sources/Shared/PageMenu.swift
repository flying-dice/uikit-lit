import UIKit

/// The page menu (§4.13), used by the Pages tree, Project Home, Recent, Search and the Page
/// screen. §0 replaces **Share…** with **Copy as Markdown** and defers Open in New Window; the
/// Page screen adds **Rename…** (an alert, since §0 defers the title menu's inline rename).
@MainActor
enum PageMenu {
    struct Handlers {
        var open: (() -> Void)?
        var rename: (() -> Void)?
        var newChild: () -> Void
        var move: () -> Void
        var delete: () -> Void
    }

    static func make(for page: Page, store: Store, undoManager: UndoManager?, handlers: Handlers) -> UIMenu {
        let siblings = store.childPages(of: page.parentId, inProject: page.projectId)
        let index = siblings.firstIndex { $0.id == page.id } ?? 0
        var first: [UIMenuElement] = []
        if let open = handlers.open {
            first.append(UIAction(title: "Open", image: UIImage(systemName: "arrow.right.circle")) { _ in open() })
        }
        first.append(UIAction(title: "New Child Page", image: UIImage(systemName: "doc.badge.plus")) { _ in handlers.newChild() })
        if let rename = handlers.rename {
            first.append(UIAction(title: "Rename…", image: UIImage(systemName: "pencil")) { _ in rename() })
        }
        return UIMenu(children: [
            UIMenu(options: .displayInline, children: first),
            UIMenu(options: .displayInline, children: [
                UIAction(title: "Move…", image: UIImage(systemName: "folder")) { _ in handlers.move() },
                UIAction(title: "Move Up", image: UIImage(systemName: "arrow.up"), attributes: index == 0 ? .disabled : []) { _ in
                    store.movePage(page.id, bySiblings: -1, undoManager: undoManager)
                },
                UIAction(title: "Move Down", image: UIImage(systemName: "arrow.down"),
                         attributes: index == siblings.count - 1 ? .disabled : []) { _ in
                    store.movePage(page.id, bySiblings: 1, undoManager: undoManager)
                },
            ]),
            UIMenu(options: .displayInline, children: [
                UIAction(title: "Copy as Markdown", image: UIImage(systemName: "doc.plaintext")) { _ in
                    UIPasteboard.general.string = markdown(for: page)
                },
                UIAction(title: "Copy Link", image: UIImage(systemName: "link")) { _ in
                    UIPasteboard.general.string = link(for: page)
                },
            ]),
            UIMenu(options: .displayInline, children: [
                UIAction(title: "Delete Page", image: UIImage(systemName: "trash"), attributes: .destructive) { _ in handlers.delete() },
            ]),
        ])
    }

    /// `# Title` plus the body.
    static func markdown(for page: Page) -> String {
        page.bodyMarkdown.isEmpty ? "# \(page.title)" : "# \(page.title)\n\n\(page.bodyMarkdown)"
    }

    /// `[Title](projects://page/<uuid>)`.
    static func link(for page: Page) -> String {
        "[\(page.title)](\(MarkdownRenderer.pageURL(page.id)?.absoluteString ?? ""))"
    }

    /// A leaf page is deleted at once, with undo. A page with children asks first: "Delete
    /// Architecture and its 2 child pages?" with **Delete 3 Pages** (§4.13).
    static func confirmDelete(_ pageID: UUID, from presenter: UIViewController, sourceView: UIView? = nil,
                              sourceItem: UIBarButtonItem? = nil, store: Store, completion: ((Bool) -> Void)? = nil) {
        guard let page = store.page(pageID) else { completion?(false); return }
        let children = store.descendantPages(of: pageID).count
        let undoManager = presenter.undoManager
        guard children > 0 else {
            store.deletePage(pageID, undoManager: undoManager)
            completion?(true)
            return
        }
        let sheet = UIAlertController(title: "Delete \(page.title) and its \(children) child \(children == 1 ? "page" : "pages")?",
                                      message: nil, preferredStyle: .actionSheet)
        sheet.addAction(UIAlertAction(title: "Delete \(children + 1) Pages", style: .destructive) { _ in
            store.deletePage(pageID, undoManager: undoManager)
            completion?(true)
        })
        sheet.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in completion?(false) })
        if let sourceItem {
            sheet.popoverPresentationController?.sourceItem = sourceItem
        } else {
            sheet.popoverPresentationController?.sourceView = sourceView ?? presenter.view
        }
        presenter.present(sheet, animated: true)
    }

    /// The New Page alert (§4.13): "New Page", or "New Child Page" with "Inside Architecture".
    /// **Create** appends the page, expands its parent and pushes the Page screen in edit mode.
    static func presentNewPageAlert(in projectID: UUID, parentID: UUID?, from presenter: UIViewController, store: Store) {
        let parent = parentID.flatMap(store.page)
        let alert = TextInputAlert.make(title: parent == nil ? "New Page" : "New Child Page",
                                        message: parent.map { "Inside \($0.title)" }, placeholder: "Title", actionTitle: "Create",
                                        autocapitalization: .words) { [weak presenter] title in
            guard let presenter else { return }
            let id = store.createPage(in: projectID, parentID: parentID, title: title, undoManager: presenter.undoManager)
            if let parentID {
                PageTreeExpansion.setExpanded(true, pageID: parentID, in: projectID, store: store)
            }
            presenter.navigationController?.pushViewController(PageViewController(pageID: id, startsEditing: true), animated: true)
        }
        presenter.present(alert, animated: true)
    }

    static func presentMoveSheet(_ pageID: UUID, from presenter: UIViewController) {
        SheetPresentation.present(MovePageViewController(pageID: pageID), from: presenter, compactDetents: [.medium(), .large()])
    }

    /// Rename through an alert with a text field (§0 defers the title menu's inline rename).
    static func presentRenameAlert(_ pageID: UUID, from presenter: UIViewController, store: Store) {
        guard let page = store.page(pageID) else { return }
        let alert = TextInputAlert.make(title: "Rename Page", placeholder: "Title", text: page.title, actionTitle: "Save",
                                        autocapitalization: .words) { [weak presenter] title in
            store.renamePage(pageID, to: title, undoManager: presenter?.undoManager)
        }
        presenter.present(alert, animated: true)
    }

    /// "Personas moved to position 1 of 2" after a move (§6 row 30).
    static func announcePosition(of pageID: UUID, store: Store) {
        guard let page = store.page(pageID) else { return }
        let siblings = store.childPages(of: page.parentId, inProject: page.projectId)
        guard let index = siblings.firstIndex(where: { $0.id == pageID }) else { return }
        UIAccessibility.post(notification: .announcement, argument: "\(page.title) moved to position \(index + 1) of \(siblings.count)")
    }

    /// VoiceOver twins of the tree's drags (§4.13): Move Up, Move Down, Move…, New Child Page.
    static func accessibilityActions(for page: Page, store: Store, undoManager: UndoManager?,
                                     move: @escaping () -> Void, newChild: @escaping () -> Void) -> [UIAccessibilityCustomAction] {
        [
            UIAccessibilityCustomAction(name: "Move Up") { _ in
                store.movePage(page.id, bySiblings: -1, undoManager: undoManager)
                announcePosition(of: page.id, store: store)
                return true
            },
            UIAccessibilityCustomAction(name: "Move Down") { _ in
                store.movePage(page.id, bySiblings: 1, undoManager: undoManager)
                announcePosition(of: page.id, store: store)
                return true
            },
            UIAccessibilityCustomAction(name: "Move…") { _ in
                move()
                return true
            },
            UIAccessibilityCustomAction(name: "New Child Page") { _ in
                newChild()
                return true
            },
        ]
    }
}
