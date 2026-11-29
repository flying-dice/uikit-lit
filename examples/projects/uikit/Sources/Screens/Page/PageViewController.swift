import UIKit

/// Read a page, and edit it in place (§4.14, D13). A container that swaps between a reader and
/// an editor child with a 0.2 s cross-dissolve (instant with Reduce Motion). `editButtonItem`
/// toggles Edit ⇄ Done; Cancel asks before discarding. The back button and swipe-back are off
/// while editing.
///
/// §0 defers the title menu and inline rename (Rename… is an alert in the ⋯ menu), the iPad
/// `.editor` style with centre undo, the formatting bar and Find in Page.
final class PageViewController: UIViewController {
    let pageID: UUID
    private let store = Store.shared
    private let reader: PageReaderViewController
    private var editor: PageEditorViewController?
    private var startsEditing: Bool
    private var moreButton: UIBarButtonItem!
    private var pagesButton: UIBarButtonItem?
    private lazy var cancelButton = UIBarButtonItem(systemItem: .cancel, primaryAction: UIAction { [weak self] _ in
        self?.cancelEditing()
    })

    init(pageID: UUID, startsEditing: Bool = false) {
        self.pageID = pageID
        self.startsEditing = startsEditing
        self.reader = PageReaderViewController(pageID: pageID)
        super.init(nibName: nil, bundle: nil)
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) is not used")
    }

    /// The screen takes first responder when it appears, so its key commands and the root's
    /// ⌘Z / shake to undo (§4.1.7) have a responder chain to travel.
    override var canBecomeFirstResponder: Bool { true }

    override func viewDidLoad() {
        super.viewDidLoad()
        title = store.page(pageID)?.title
        navigationItem.largeTitleDisplayMode = .never
        view.backgroundColor = .systemBackground
        reader.startEditing = { [weak self] in self?.setEditing(true, animated: true) }
        embed(reader)
        configureNavigationItem()
        NotificationCenter.default.addObserver(self, selector: #selector(storeDidChange(_:)), name: Store.didChangeNotification, object: store)
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        if startsEditing {
            // The New Page flow opens straight into edit mode with the cursor in the body.
            startsEditing = false
            setEditing(true, animated: false)
        } else if !isEditing {
            // `lastViewedAt` is set when the page appears in read mode (§4.14.2); it drives Recent.
            store.markPageViewed(pageID)
            becomeFirstResponder()
        }
    }

    // MARK: - Setup

    private func embed(_ child: UIViewController) {
        addChild(child)
        child.view.frame = view.bounds
        child.view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        view.addSubview(child.view)
        child.didMove(toParent: self)
    }

    private func configureNavigationItem() {
        moreButton = UIBarButtonItem(image: UIImage(systemName: "ellipsis.circle"), menu: UIMenu(children: [
            UIDeferredMenuElement.uncached { [weak self] completion in
                guard let self, let page = store.page(pageID) else { return completion([]) }
                completion(PageMenu.make(for: page, store: store, undoManager: undoManager, handlers: .init(
                    open: nil,
                    rename: { [weak self] in self.map { PageMenu.presentRenameAlert($0.pageID, from: $0, store: $0.store) } },
                    newChild: { [weak self] in self.map { PageMenu.presentNewPageAlert(in: page.projectId, parentID: $0.pageID, from: $0, store: $0.store) } },
                    move: { [weak self] in self.map { PageMenu.presentMoveSheet($0.pageID, from: $0) } },
                    delete: { [weak self] in
                        guard let self else { return }
                        PageMenu.confirmDelete(pageID, from: self, sourceItem: moreButton, store: store)
                    })).children)
            },
        ]))
        moreButton.accessibilityLabel = "More"
        // iPad: a Pages button after the back button opens the tree as a popover (§4.14.1).
        if traitCollection.userInterfaceIdiom == .pad {
            let pages = UIBarButtonItem(image: UIImage(systemName: "list.bullet.indent"), primaryAction: UIAction { [weak self] _ in
                self?.presentPagesPopover()
            })
            pages.accessibilityLabel = "Pages"
            pagesButton = pages
        }
        updateNavigationItems()
    }

    private func updateNavigationItems() {
        if isEditing {
            navigationItem.leftBarButtonItems = [cancelButton]
            navigationItem.hidesBackButton = true
            navigationItem.rightBarButtonItems = [editButtonItem]
        } else {
            navigationItem.leftBarButtonItems = pagesButton.map { [$0] }
            navigationItem.leftItemsSupplementBackButton = true
            navigationItem.hidesBackButton = false
            // Visual order left to right: More, Edit.
            navigationItem.rightBarButtonItems = [editButtonItem, moreButton]
        }
    }

    // MARK: - Editing

    override func setEditing(_ editing: Bool, animated: Bool) {
        guard editing != isEditing else { return }
        if !editing, let editor {
            // Done saves the body as one "Edit Page" step.
            store.updatePageBody(pageID, to: editor.text, undoManager: undoManager)
        }
        super.setEditing(editing, animated: animated)
        if editing {
            let editor = PageEditorViewController(text: store.page(pageID)?.bodyMarkdown ?? "")
            self.editor = editor
            swap(from: reader, to: editor, animated: animated) { editor.beginEditing() }
        } else if let editor {
            reader.render()
            swap(from: editor, to: reader, animated: animated) { [weak self] in self?.becomeFirstResponder() }
            self.editor = nil
        }
        navigationController?.interactivePopGestureRecognizer?.isEnabled = !editing
        updateNavigationItems()
    }

    /// Cancel: if dirty, an action sheet offers Discard Changes / Keep Editing; otherwise it
    /// simply returns to read mode.
    private func cancelEditing() {
        guard let editor else { return }
        guard editor.isDirty else {
            discardEdits()
            return
        }
        let sheet = UIAlertController(title: nil, message: nil, preferredStyle: .actionSheet)
        sheet.addAction(UIAlertAction(title: "Discard Changes", style: .destructive) { [weak self] _ in self?.discardEdits() })
        sheet.addAction(UIAlertAction(title: "Keep Editing", style: .cancel))
        sheet.popoverPresentationController?.sourceItem = cancelButton
        present(sheet, animated: true)
    }

    /// Back to read mode without saving.
    private func discardEdits() {
        guard let editor else { return }
        self.editor = nil
        super.setEditing(false, animated: true)
        swap(from: editor, to: reader, animated: true) { [weak self] in self?.becomeFirstResponder() }
        navigationController?.interactivePopGestureRecognizer?.isEnabled = true
        updateNavigationItems()
    }

    /// `transition(from:to:)` with a 0.2 s cross-dissolve, instant with Reduce Motion.
    private func swap(from old: UIViewController, to new: UIViewController, animated: Bool, completion: @escaping () -> Void) {
        old.willMove(toParent: nil)
        addChild(new)
        new.view.frame = view.bounds
        new.view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        let animate = animated && !UIAccessibility.isReduceMotionEnabled
        transition(from: old, to: new, duration: animate ? 0.2 : 0, options: .transitionCrossDissolve, animations: nil) { _ in
            old.removeFromParent()
            new.didMove(toParent: self)
            completion()
        }
    }

    // MARK: - Actions

    private func presentPagesPopover() {
        guard let page = store.page(pageID) else { return }
        let tree = PagesViewController(projectID: page.projectId, highlightedPageID: pageID) { [weak self] selectedID in
            guard let self else { return }
            dismiss(animated: true)
            if selectedID != pageID {
                navigationController?.pushViewController(PageViewController(pageID: selectedID), animated: true)
            }
        }
        SheetPresentation.presentPicker(tree, from: self, sourceItem: pagesButton)
    }

    /// If the page is deleted (from its own menu or elsewhere), the screen pops itself (§3.6).
    @objc private func storeDidChange(_ notification: Notification) {
        guard let page = store.page(pageID) else {
            guard let navigationController, navigationController.viewControllers.contains(self) else { return }
            if navigationController.topViewController === self {
                navigationController.popViewController(animated: true)
            } else {
                navigationController.viewControllers.removeAll { $0 === self }
            }
            return
        }
        title = page.title
        if !isEditing { reader.render() }
    }

    // MARK: - Keyboard

    override var keyCommands: [UIKeyCommand]? {
        if isEditing {
            return [
                UIKeyCommand(title: "Done", action: #selector(doneCommand), input: "\r", modifierFlags: .command),
                KeyCommands.escape(title: "Cancel", action: #selector(cancelCommand)),
            ]
        }
        return [
            UIKeyCommand(title: "Edit", action: #selector(editCommand), input: "e", modifierFlags: .command),
            UIKeyCommand(title: "New Child Page", action: #selector(newChildCommand), input: "n", modifierFlags: [.shift, .command]),
            UIKeyCommand(title: "Delete Page", action: #selector(deleteCommand), input: "\u{8}", modifierFlags: .command),
        ]
    }

    @objc private func deleteCommand() {
        PageMenu.confirmDelete(pageID, from: self, sourceItem: moreButton, store: store)
    }

    @objc private func doneCommand() { setEditing(false, animated: true) }
    @objc private func cancelCommand() { cancelEditing() }
    @objc private func editCommand() { setEditing(true, animated: true) }
    @objc private func newChildCommand() {
        guard let page = store.page(pageID) else { return }
        PageMenu.presentNewPageAlert(in: page.projectId, parentID: pageID, from: self, store: store)
    }
}
