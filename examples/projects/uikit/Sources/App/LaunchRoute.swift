import UIKit

/// Development hook for screenshots: drives the app into a documented state at launch through
/// the same calls a tap would make. Not user-facing.
///
///     xcrun simctl launch <udid> com.example.projects -route "project=MOB,push=board"
///
/// Steps, comma-separated, run 0.6 s apart: `orientation=landscape|portrait`, `sidebar=hidden|visible`, `projects`,
/// `project=<KEY>`, `recent`, `search`, `settings` (tab or sheet), `settings-sheet`,
/// `editor=new|<KEY>`, `push=board|backlog|pages|people|labels|archived`,
/// `issue=<KEY-N>`, `page=<title>`, `edit-list`, `archive=<KEY>`, `undo`, `erase`, `restore`, `back`, `dump`.
///
/// `-resetStore YES` replaces the store with fresh sample data before the UI loads (UI tests).
@MainActor
enum LaunchRoute {
    static func prepareStore() {
        guard UserDefaults.standard.bool(forKey: "resetStore") else { return }
        Store.shared.eraseAllData(undoManager: nil)
        Store.shared.restoreSampleData(undoManager: nil)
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
            root.undoManager?.undo()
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

    /// The navigation controller on top: a presented sheet's, else the selected tab's.
    private static func topNavigationController(_ root: RootTabBarController) -> UINavigationController? {
        var top: UIViewController = root
        while let presented = top.presentedViewController { top = presented }
        if let navigationController = top as? UINavigationController { return navigationController }
        return root.selectedViewController as? UINavigationController
    }
}
