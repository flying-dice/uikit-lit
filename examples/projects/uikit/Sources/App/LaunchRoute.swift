import UIKit

/// Development hook for screenshots: drives the app into a documented state at launch through
/// the same calls a tap would make. Not user-facing.
///
///     xcrun simctl launch <udid> com.example.projects -route "project=MOB,push=board"
///
/// Steps, comma-separated, run 0.6 s apart: `orientation=landscape|portrait`, `sidebar=hidden|visible`, `projects`,
/// `project=<KEY>`, `recent`, `search`, `settings` (tab or sheet), `settings-sheet`,
/// `editor=new|<KEY>`, `push=board|backlog|pages|people|labels|archived`,
/// `issue=<KEY-N>`, `page=<title>`, `edit-list`, `archive=<KEY>`, `undo`, `erase`, `restore`, `back`, `dump`,
/// `new-issue`, `edit-issue=<KEY-N>`, `tap=<row text>` (primary action of the visible row with that text),
/// `bar=<accessibility label or title>` (primary action of a bar button), `select=<count>` (first rows),
/// `segment=<index>` (a segment of the compact board title), `edit-page` (the top page into edit mode),
/// `move-page=<title>` (the Move Page sheet), `new-page=<title>` (an empty top-level page, in read mode),
/// `query=<text>[|issues|pages]` (types into Search), `recent-searches=<a|b>` (seeds recent searches),
/// `new-issue-anywhere` (the New Issue sheet with its Project row), `new-project=<KEY>` (an empty project "Garden",
/// selected), `add-issue=<title>` (a To Do task in the current project), `filter=<person>` (the Board and Backlog
/// filters of the current project, set to one assignee), `clear=labels|people`, `detent=large|medium` (the sheet on
/// top), `scroll=bottom` (the top list). The parity screenshot set (`examples/projects/parity/uikit/manifest.json`) is built from these steps.
///
/// `-resetStore YES` replaces the store with fresh sample data before the UI loads (UI tests).
@MainActor
enum LaunchRoute {
    static func prepareStore() {
        guard UserDefaults.standard.bool(forKey: "resetStore") else { return }
        Store.shared.eraseAllData(undoManager: nil)
        Store.shared.restoreSampleData(undoManager: nil)
        RecentSearches.clear()
        // Per-project UI state (§2.9) is keyed by project IDs that the reset just replaced.
        let defaults = UserDefaults.standard
        for key in defaults.dictionaryRepresentation().keys
        where ["board.filter.", "backlog.filter.", "pages.expanded.", "issueEditor.lastProject"].contains(where: key.hasPrefix) {
            defaults.removeObject(forKey: key)
        }
    }

    static func apply(to root: RootTabBarController) {
        guard let route = UserDefaults.standard.string(forKey: "route"), !route.isEmpty else { return }
        let steps = route.split(separator: ",").map { String($0).trimmingCharacters(in: .whitespaces) }
        for (index, step) in steps.enumerated() {
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.8 + Double(index) * 0.6) {
                perform(step, root: root)
            }
        }
    }

    private static func perform(_ step: String, root: RootTabBarController) {
        let store = Store.shared
        let parts = step.split(separator: "=", maxSplits: 1).map(String.init)
        let name = parts[0]
        let value = parts.count > 1 ? parts[1] : ""
        NSLog("%@", "[route] \(step)")
        switch name {
        case "sidebar":
            root.sidebar.isHidden = value == "hidden"
        case "projects":
            root.showProjectsList()
        case "project":
            if let project = store.activeProjects.first(where: { $0.key == value }) {
                root.showProject(project.id)
            }
        case "recent":
            root.showRecent()
        case "search":
            root.showSearch()
        case "settings":
            root.showSettings()
        case "settings-sheet":
            root.presentSettingsSheet(from: root)
        case "editor":
            let project = store.activeProjects.first { $0.key == value }
            root.presentProjectEditor(projectID: project?.id)
        case "push":
            push(value, root: root)
        case "issue":
            if let issue = store.document.issues.first(where: { store.key(for: $0) == value }) {
                topNavigationController(root)?.pushViewController(IssueDetailViewController(issueID: issue.id), animated: true)
            }
        case "page":
            if let page = store.document.pages.first(where: { $0.title == value }) {
                topNavigationController(root)?.pushViewController(PageViewController(pageID: page.id), animated: true)
            }
        case "edit-list":
            topNavigationController(root)?.topViewController?.setEditing(true, animated: true)
        case "archive":
            if let project = store.activeProjects.first(where: { $0.key == value }) {
                store.archiveProject(project.id, undoManager: root.undoManager)
            }
        case "undo":
            // What Edit ▸ Undo (⌘Z) does: `undo:` to the first responder, up the chain to the root.
            let handled = UIApplication.shared.sendAction(#selector(RootTabBarController.undo(_:)), to: nil, from: nil, for: nil)
            NSLog("%@", "[route] undo handled by the responder chain: \(handled)")
        case "new-issue":
            let projectID = currentProjectID(root) ?? store.activeProjects.first?.id
            if let projectID {
                SheetPresentation.present(IssueEditorViewController(projectID: projectID), from: topViewController(root))
            }
        case "new-issue-anywhere":
            // The global ⌘N outside a project: the editor asks for a project.
            SheetPresentation.present(IssueEditorViewController(projectID: nil), from: topViewController(root))
        case "edit-issue":
            if let issue = store.document.issues.first(where: { store.key(for: $0) == value }) {
                SheetPresentation.present(IssueEditorViewController(projectID: issue.projectId, issueID: issue.id), from: topViewController(root))
            }
        case "tap":
            tapRow(named: value, root: root)
        case "bar":
            let item = topNavigationController(root)?.topViewController.flatMap { viewController in
                (viewController.navigationItem.rightBarButtonItems ?? []) + (viewController.navigationItem.leftBarButtonItems ?? [])
            }?.first { $0.accessibilityLabel == value || $0.title == value }
            item?.primaryAction?.performWithSender(nil, target: nil)
        case "new-page":
            if let projectID = currentProjectID(root) ?? store.activeProjects.first?.id {
                let id = store.createPage(in: projectID, parentID: nil, title: value, undoManager: nil)
                topNavigationController(root)?.pushViewController(PageViewController(pageID: id), animated: true)
            }
        case "edit-page":
            topViewController(root).setEditing(true, animated: false)
        case "move-page":
            if let page = store.document.pages.first(where: { $0.title == value }) {
                PageMenu.presentMoveSheet(page.id, from: topViewController(root))
            }
        case "query":
            // Types into the Search field (`query=offline`, optionally `|issues` / `|pages` for the scope).
            let parts = value.split(separator: "|").map(String.init)
            guard let search = (root.selectedViewController as? UINavigationController)?.viewControllers.first as? SearchViewController,
                  let controller = search.navigationItem.searchController else { break }
            controller.isActive = true
            controller.searchBar.text = parts.first
            if parts.count > 1, let scope = SearchEngine.Scope.allCases.first(where: { $0.title.lowercased() == parts[1] }) {
                controller.searchBar.selectedScopeButtonIndex = scope.rawValue
            }
            controller.searchResultsUpdater?.updateSearchResults(for: controller)
        case "recent-searches":
            for query in value.split(separator: "|") { RecentSearches.add(String(query)) }
        case "segment":
            // A tap on a segment of the top screen's segmented title (the compact board).
            let control = topViewController(root).navigationItem.titleView as? UISegmentedControl
            let index = Int(value) ?? 0
            control?.selectedSegmentIndex = index
            control?.actionForSegment(at: index)?.performWithSender(control, target: nil)
        case "select":
            guard let collectionView = topCollectionView(root) else { break }
            for item in 0..<(Int(value) ?? 1) {
                let indexPath = IndexPath(item: item, section: 0)
                collectionView.selectItem(at: indexPath, animated: false, scrollPosition: [])
                collectionView.delegate?.collectionView?(collectionView, didSelectItemAt: indexPath)
            }
        case "erase":
            store.eraseAllData(undoManager: nil)
        case "restore":
            store.restoreSampleData(undoManager: nil)
        case "orientation":
            let orientations: UIInterfaceOrientationMask = value == "landscape" ? .landscapeRight : .portrait
            root.view.window?.windowScene?.requestGeometryUpdate(.iOS(interfaceOrientations: orientations)) { error in
                NSLog("%@", "[route] orientation failed: \(error)")
            }
        case "back":
            topNavigationController(root)?.popViewController(animated: true)
        case "new-project":
            let id = store.createProject(name: "Garden", key: value, summary: "", symbolName: "leaf", color: .green, undoManager: nil)
            root.showProject(id)
        case "add-issue":
            if let projectID = currentProjectID(root) ?? root.currentProjectID {
                _ = store.createIssue(in: projectID, draft: IssueDraft(type: .task, title: value, status: .todo), undoManager: nil)
            }
        case "filter":
            if let projectID = currentProjectID(root) ?? root.currentProjectID,
               let person = store.document.people.first(where: { $0.name == value }) {
                let filter = IssueFilter(assignee: .person(person.id))
                filter.save(key: BoardViewController.filterKey(projectID))
                filter.save(key: BacklogViewController.filterKey(projectID))
            }
        case "clear":
            if value == "labels" {
                for label in store.document.labels { store.deleteLabel(label.id, undoManager: nil) }
            } else if value == "people" {
                for person in store.document.people { store.deletePerson(person.id, undoManager: nil) }
            }
        case "scroll":
            // `scroll=bottom`: the top screen's list, scrolled to its end.
            // Twice, because self-sizing rows replace their estimated heights once they're on screen.
            if let collectionView = topCollectionView(root), collectionView.numberOfSections > 0 {
                let section = collectionView.numberOfSections - 1
                let item = collectionView.numberOfItems(inSection: section) - 1
                for _ in 0..<2 where item >= 0 {
                    collectionView.scrollToItem(at: IndexPath(item: item, section: section), at: .bottom, animated: false)
                    collectionView.layoutIfNeeded()
                }
            }
        case "detent":
            var top: UIViewController = root
            while let presented = top.presentedViewController { top = presented }
            // A popover adapts to a sheet in compact width; its detents live on the adaptive controller.
            let sheet = top.traitCollection.horizontalSizeClass == .compact
                ? (top.popoverPresentationController?.adaptiveSheetPresentationController ?? top.sheetPresentationController)
                : top.sheetPresentationController
            sheet?.animateChanges {
                sheet?.selectedDetentIdentifier = value == "large" ? .large : .medium
            }
        case "dump":
            let stack = (root.selectedViewController as? UINavigationController)?.viewControllers
                .map { String(describing: type(of: $0)) } ?? []
            NSLog("%@", "[route] dump: tab=\(root.selectedTab?.identifier ?? "nil") stack=\(stack) "
                + "sidebarHidden=\(root.sidebar.isHidden) sizeClass=\(root.traitCollection.horizontalSizeClass.rawValue) "
                + "tabBarHidden=\(root.isTabBarHidden)")
            if let navigationController = root.selectedViewController as? UINavigationController,
               let scrollView = navigationController.topViewController?.view.subviews.first as? UIScrollView {
                NSLog("%@", "[route] dump: navBar=\(navigationController.navigationBar.frame) offset=\(scrollView.contentOffset.y) "
                    + "inset=\(scrollView.adjustedContentInset.top)")
            }
        default:
            NSLog("%@", "[route] unknown step \(step)")
        }
    }

    private static func push(_ destination: String, root: RootTabBarController) {
        guard let navigationController = topNavigationController(root) else { return }
        let projectID = navigationController.viewControllers.compactMap { ($0 as? ProjectHomeViewController)?.projectID }.last
        let viewController: UIViewController?
        switch destination {
        case "board": viewController = projectID.map { BoardViewController(projectID: $0) }
        case "backlog": viewController = projectID.map { BacklogViewController(projectID: $0) }
        case "pages": viewController = projectID.map { PagesViewController(projectID: $0) }
        case "people": viewController = PeopleViewController()
        case "labels": viewController = LabelsViewController()
        case "archived": viewController = ArchivedProjectsViewController()
        default: viewController = nil
        }
        if let viewController {
            navigationController.pushViewController(viewController, animated: true)
        }
    }

    private static func topViewController(_ root: RootTabBarController) -> UIViewController {
        var top: UIViewController = root
        while let presented = top.presentedViewController { top = presented }
        if top === root { top = root.selectedViewController ?? root }
        return (top as? UINavigationController)?.topViewController ?? top
    }

    private static func currentProjectID(_ root: RootTabBarController) -> UUID? {
        topNavigationController(root)?.viewControllers.compactMap { ($0 as? ProjectHomeViewController)?.projectID }.last
    }

    private static func topCollectionView(_ root: RootTabBarController) -> UICollectionView? {
        func find(in view: UIView) -> UICollectionView? {
            if let collectionView = view as? UICollectionView { return collectionView }
            for subview in view.subviews { if let found = find(in: subview) { return found } }
            return nil
        }
        return find(in: topViewController(root).view)
    }

    /// Runs the collection view delegate's primary action for the visible row whose text matches.
    private static func tapRow(named name: String, root: RootTabBarController) {
        guard let collectionView = topCollectionView(root) else { return }
        for indexPath in collectionView.indexPathsForVisibleItems.sorted() {
            guard let cell = collectionView.cellForItem(at: indexPath) else { continue }
            let text = (cell.contentConfiguration as? UIListContentConfiguration)?.text
            if text == name || cell.accessibilityLabel?.contains(name) == true {
                collectionView.delegate?.collectionView?(collectionView, performPrimaryActionForItemAt: indexPath)
                return
            }
        }
    }

    /// The navigation controller on top: a presented sheet's, else the selected tab's.
    private static func topNavigationController(_ root: RootTabBarController) -> UINavigationController? {
        var top: UIViewController = root
        while let presented = top.presentedViewController { top = presented }
        if let navigationController = top as? UINavigationController { return navigationController }
        return root.selectedViewController as? UINavigationController
    }
}

