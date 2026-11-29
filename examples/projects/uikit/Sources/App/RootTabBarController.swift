import UIKit

/// The root of every scene (§3.1, §4.2): one `UITabBarController` using the iOS 18 `tabs` API
/// with `mode = .tabSidebar` on every device (D1).
///
/// ```
/// UITabGroup "Projects"  (managing nav = ProjectsNavigationController, root = ProjectsListViewController)
/// ├─ UITab per active project → ProjectHomeViewController
/// UITab "Recent"         → UINavigationController(RecentViewController)
/// UISearchTab "Search"   → UINavigationController(SearchViewController)
/// UITab "Settings"       → UINavigationController(SettingsViewController)   (.sidebarOnly)
/// ```
final class RootTabBarController: UITabBarController, UITabBarControllerDelegate, UITabBarController.Sidebar.Delegate {
    static let projectsTabIdentifier = "projects"
    static let recentTabIdentifier = "recent"
    static let settingsTabIdentifier = "settings"
    private static let projectTabPrefix = "project."

    static func tabIdentifier(forProject id: UUID) -> String {
        projectTabPrefix + id.uuidString
    }

    static func projectID(forTabIdentifier identifier: String) -> UUID? {
        guard identifier.hasPrefix(projectTabPrefix) else { return nil }
        return UUID(uuidString: String(identifier.dropFirst(projectTabPrefix.count)))
    }

    private let store = Store.shared
    private let projectsNavigationController = ProjectsNavigationController()
    private let projectsListViewController = ProjectsListViewController()
    private var projectsGroup: UITabGroup!
    private var settingsTab: UITab!
    /// Project tabs are kept and updated in place, so identifiers, selection and the
    /// Project Home instances survive every rebuild.
    private var projectTabs: [UUID: UITab] = [:]
    private var lastNonSettingsTab: UITab?
    /// §3.3: the sidebar is visible on first launch, then remembered (§2.9, UserDefaults).
    private static let sidebarHiddenKey = "sidebarHidden"

    init() {
        super.init(nibName: nil, bundle: nil)
        mode = .tabSidebar
        customizationIdentifier = "projects.tabs"
        delegate = self
        sidebar.delegate = self
        sidebar.isHidden = UserDefaults.standard.bool(forKey: Self.sidebarHiddenKey)
        tabs = makeTabs()
        // SDK check (§10.1): `.sidebarOnly` alone doesn't keep Settings out of the iPhone
        // bottom bar on iOS 18.2. `compactTabIdentifiers` filters the compact bar to
        // Projects · Recent · Search (D18).
        compactTabIdentifiers = tabs.filter { $0 !== settingsTab }.map(\.identifier)
        updateProjectTabs()
        NotificationCenter.default.addObserver(self, selector: #selector(storeDidChange(_:)), name: Store.didChangeNotification, object: store)
        registerForTraitChanges([UITraitHorizontalSizeClass.self]) { (self: Self, _: UITraitCollection) in
            self.horizontalSizeClassDidChange()
        }
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) is not used")
    }

    // MARK: - Undo (§4.1.7)

    /// The root takes first responder so shake to undo and ⌘Z reach the window's undo manager
    /// when no text field is editing.
    override var canBecomeFirstResponder: Bool { true }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        becomeFirstResponder()
    }

    /// ⌘Z / ⇧⌘Z use the standard `undo:` / `redo:` actions: on iPad the system main menu's
    /// Edit ▸ Undo owns ⌘Z and sends `undo:` up the responder chain, so a key command with a
    /// private selector never fires there. On iPhone, these key commands provide the shortcut.
    ///
    /// §0 defers the main menu, so the app-wide commands of the §4.2 table live here and feed
    /// the ⌘ HUD directly. They're validated per screen: project commands need a project on
    /// show, Back needs a stack to pop, and nothing app-wide is offered while a sheet is up or
    /// a page is being edited. A command the screen on show already provides (⌘N on the Board,
    /// ⇧⌘N in Pages) is left out, so the HUD lists each shortcut once.
    override var keyCommands: [UIKeyCommand]? {
        let undo = UIKeyCommand(title: undoManager?.undoMenuItemTitle ?? "Undo", action: #selector(undo(_:)),
                                input: "z", modifierFlags: .command)
        let redo = UIKeyCommand(title: undoManager?.redoMenuItemTitle ?? "Redo", action: #selector(redo(_:)),
                                input: "z", modifierFlags: [.shift, .command])
        guard presentedViewController == nil else { return [undo, redo] }
        var commands = [undo, redo]
        commands.append(UIKeyCommand(title: "Settings…", action: #selector(settingsCommand), input: ",", modifierFlags: .command))
        if !store.activeProjects.isEmpty {
            commands.append(UIKeyCommand(title: "New Issue", action: #selector(newIssueCommand), input: "n", modifierFlags: .command))
        }
        if currentProjectID != nil {
            commands.append(UIKeyCommand(title: "New Page", action: #selector(newPageCommand), input: "n", modifierFlags: [.shift, .command]))
        }
        commands.append(UIKeyCommand(title: "New Project", action: #selector(newProjectCommand), input: "n", modifierFlags: [.control, .command]))
        if currentProjectID != nil, !isStackLocked {
            commands += ProjectSection.allCases.map { section in
                UIKeyCommand(title: section.title, action: #selector(projectSectionCommand(_:)), input: String(section.rawValue),
                             modifierFlags: .command)
            }
        }
        if let navigationController = selectedNavigationController, navigationController.viewControllers.count > 1, !isStackLocked {
            commands.append(UIKeyCommand(title: "Back", action: #selector(backCommand), input: "[", modifierFlags: .command))
        }
        commands.append(UIKeyCommand(title: "Search", action: #selector(searchCommand), input: "f", modifierFlags: .command))
        commands.append(UIKeyCommand(title: "Recent", action: #selector(recentCommand), input: "r", modifierFlags: [.shift, .command]))
        let local = Set((selectedNavigationController?.topViewController?.keyCommands ?? []).map(Self.shortcut))
        return commands.filter { !local.contains(Self.shortcut($0)) }
    }

    private static func shortcut(_ command: UIKeyCommand) -> String {
        "\(command.modifierFlags.rawValue)-\(command.input ?? "")"
    }

    /// Project Home / Board / Backlog / Pages on ⌘0 / ⌘1 / ⌘2 / ⌘3 (§4.2 View).
    enum ProjectSection: Int, CaseIterable {
        case home, board, backlog, pages

        var title: String {
            switch self {
            case .home: "Project Home"
            case .board: "Board"
            case .backlog: "Backlog"
            case .pages: "Pages"
            }
        }
    }

    private var selectedNavigationController: UINavigationController? {
        selectedViewController as? UINavigationController
    }

    /// The project on show: its tab is selected (the sidebar row, or a row of the Projects list).
    var currentProjectID: UUID? {
        guard let tab = selectedTab, let id = Self.projectID(forTabIdentifier: tab.identifier),
              store.project(id) != nil else { return nil }
        return id
    }

    /// A page in edit mode hides the back button: leaving it has to go through Cancel or Done.
    private var isStackLocked: Bool {
        selectedNavigationController?.topViewController?.navigationItem.hidesBackButton ?? false
    }

    @objc private func searchCommand() {
        showSearch()
        let navigationController = selectedViewController as? UINavigationController
        navigationController?.popToRootViewController(animated: false)
        (navigationController?.viewControllers.first as? SearchViewController)?.focusSearchField()
    }

    @objc private func settingsCommand() { showSettings() }
    @objc private func recentCommand() { showRecent() }
    @objc private func newProjectCommand() { presentProjectEditor(projectID: nil) }

    /// In a project the editor creates there; anywhere else it asks for a project (§4.11).
    @objc private func newIssueCommand() {
        SheetPresentation.present(IssueEditorViewController(projectID: currentProjectID), from: self)
    }

    @objc private func newPageCommand() {
        guard let projectID = currentProjectID, let top = selectedNavigationController?.topViewController else { return }
        PageMenu.presentNewPageAlert(in: projectID, parentID: nil, from: top, store: store)
    }

    @objc private func backCommand() {
        selectedNavigationController?.popViewController(animated: true)
    }

    /// Pops to the project's Home, then pushes the section (§4.2).
    @objc private func projectSectionCommand(_ command: UIKeyCommand) {
        guard let projectID = currentProjectID, let input = command.input, let raw = Int(input),
              let section = ProjectSection(rawValue: raw), let navigationController = selectedNavigationController else { return }
        if let home = navigationController.viewControllers.last(where: { ($0 as? ProjectHomeViewController)?.projectID == projectID }) {
            navigationController.popToViewController(home, animated: section == .home)
        }
        let destination: UIViewController? = switch section {
        case .home: nil
        case .board: BoardViewController(projectID: projectID)
        case .backlog: BacklogViewController(projectID: projectID)
        case .pages: PagesViewController(projectID: projectID)
        }
        if let destination {
            navigationController.pushViewController(destination, animated: true)
        }
    }

    override func canPerformAction(_ action: Selector, withSender sender: Any?) -> Bool {
        switch action {
        case #selector(undo(_:)): return undoManager?.canUndo ?? false
        case #selector(redo(_:)): return undoManager?.canRedo ?? false
        default: return super.canPerformAction(action, withSender: sender)
        }
    }

    @objc func undo(_ sender: Any?) { undoManager?.undo() }
    @objc func redo(_ sender: Any?) { undoManager?.redo() }

    // MARK: - Tabs

    private func makeTabs() -> [UITab] {
        let list = projectsListViewController
        let group = UITabGroup(title: "Projects", image: UIImage(systemName: "square.stack.3d.up"),
                               identifier: Self.projectsTabIdentifier, children: []) { _ in list }
        group.managingNavigationController = projectsNavigationController
        group.preferredPlacement = .fixed
        group.allowsReordering = true
        group.sidebarActions = [
            UIAction(title: "New Project", image: UIImage(systemName: "plus")) { [weak self] _ in
                self?.presentProjectEditor(projectID: nil)
            },
        ]
        projectsGroup = group

        let recent = UITab(title: "Recent", image: UIImage(systemName: "clock"), identifier: Self.recentTabIdentifier) { _ in
            Self.tabNavigationController(root: RecentViewController())
        }
        recent.preferredPlacement = .default

        let search = UISearchTab { _ in
            Self.tabNavigationController(root: SearchViewController())
        }
        search.preferredPlacement = .pinned

        let settings = UITab(title: "Settings", image: UIImage(systemName: "gearshape"), identifier: Self.settingsTabIdentifier) { _ in
            Self.tabNavigationController(root: SettingsViewController(showsDoneButton: false))
        }
        settings.preferredPlacement = .sidebarOnly
        settingsTab = settings

        return [group, recent, search, settings]
    }

    private static func tabNavigationController(root: UIViewController) -> UINavigationController {
        let navigationController = UINavigationController(rootViewController: root)
        navigationController.navigationBar.prefersLargeTitles = true
        return navigationController
    }

    private func makeProjectTab(for project: Project) -> UITab {
        let projectID = project.id
        let tab = UITab(title: project.name, image: UIImage(systemName: project.symbolName),
                        identifier: Self.tabIdentifier(forProject: projectID)) { _ in
            ProjectHomeViewController(projectID: projectID)
        }
        tab.preferredPlacement = .optional
        return tab
    }

    /// Rebuilds the group's children from the store with stable identifiers (§3.1).
    private func updateProjectTabs() {
        let projects = store.activeProjects
        let oldChildren = projectsGroup.children
        let selectedProjectID = selectedTab.flatMap { Self.projectID(forTabIdentifier: $0.identifier) }

        var children: [UITab] = []
        for project in projects {
            let tab = projectTabs[project.id] ?? makeProjectTab(for: project)
            tab.title = project.name
            tab.subtitle = project.key
            tab.image = UIImage(systemName: project.symbolName)
            let overdue = store.overdueCount(inProject: project.id)
            tab.badgeValue = overdue > 0 ? String(overdue) : nil
            projectTabs[project.id] = tab
            children.append(tab)
        }
        let activeIDs = Set(projects.map(\.id))
        for id in projectTabs.keys where !activeIDs.contains(id) {
            projectTabs[id] = nil
        }

        if children.map(\.identifier) != oldChildren.map(\.identifier) {
            projectsGroup.children = children
            projectsGroup.displayOrderIdentifiers = children.map(\.identifier)
        }

        // §3.6: archiving the selected project selects the next project tab, or the Projects list.
        if let selectedProjectID, !activeIDs.contains(selectedProjectID) {
            let oldIndex = oldChildren.firstIndex { $0.identifier == Self.tabIdentifier(forProject: selectedProjectID) } ?? 0
            if children.isEmpty {
                showProjectsList()
            } else {
                selectedTab = children[min(oldIndex, children.count - 1)]
            }
        }

        for tab in children {
            sidebar.reconfigureItem(for: tab)
        }
        updateSidebarFooter()
    }

    /// "On This Device · 3 projects" (§4.2). The SDK has a footer slot.
    private func updateSidebarFooter() {
        var content = UIListContentConfiguration.cell()
        content.image = UIImage(systemName: UIDevice.current.userInterfaceIdiom == .pad ? "ipad" : "iphone")
        content.text = "On This Device"
        let count = store.activeProjects.count
        content.secondaryText = count == 1 ? "1 project" : "\(count) projects"
        content.secondaryTextProperties.color = .secondaryLabel
        sidebar.footerContentConfiguration = content
    }

    @objc private func storeDidChange(_ notification: Notification) {
        updateProjectTabs()
    }

    // MARK: - Navigation

    /// Selects the project's tab; the managing navigation controller shows its Project Home.
    func showProject(_ projectID: UUID) {
        guard let tab = projectTabs[projectID] else { return }
        selectedTab = tab
    }

    func showProjectsList() {
        selectedTab = projectsGroup
        projectsNavigationController.popToRootViewController(animated: false)
    }

    func showRecent() {
        selectedTab = tab(forIdentifier: Self.recentTabIdentifier)
    }

    func showSearch() {
        selectedTab = tabs.first { $0 is UISearchTab }
    }

    /// Settings is the sidebar tab when the sidebar is showing, a sheet otherwise (D18).
    func showSettings() {
        if isSidebarShowing {
            selectedTab = settingsTab
        } else {
            presentSettingsSheet(from: self)
        }
    }

    func presentSettingsSheet(from presenter: UIViewController) {
        SheetPresentation.present(SettingsViewController(showsDoneButton: true), from: presenter, prefersLargeTitles: true)
    }

    func presentProjectEditor(projectID: UUID?) {
        SheetPresentation.present(ProjectEditorViewController(projectID: projectID), from: self)
    }

    private var isSidebarShowing: Bool {
        traitCollection.horizontalSizeClass == .regular && !sidebar.isHidden
    }

    // MARK: - Size-class changes (§3.4)

    private func horizontalSizeClassDidChange() {
        // Settings is sidebar-only: in compact, go back to the previous tab and present nothing.
        if traitCollection.horizontalSizeClass == .compact, selectedTab === settingsTab {
            selectedTab = lastNonSettingsTab ?? projectsGroup
        }
        updateProjectsStackForSidebar()
    }

    /// With the sidebar visible, the sidebar is the list, so Project Home is the stack's root.
    /// In compact and floating-bar modes the Projects list is the root again. The same view
    /// controller instances stay on screen either way.
    private func updateProjectsStackForSidebar() {
        let list = projectsListViewController
        var stack = projectsNavigationController.viewControllers
        if isSidebarShowing {
            guard stack.count > 1, stack.first === list else { return }
            stack.removeFirst()
        } else {
            guard !stack.isEmpty, stack.first !== list else { return }
            stack.insert(list, at: 0)
        }
        projectsNavigationController.setViewControllers(stack, animated: false)
    }

    // MARK: - UITabBarControllerDelegate

    func tabBarController(_ tabBarController: UITabBarController, didSelectTab selectedTab: UITab, previousTab: UITab?) {
        if selectedTab !== settingsTab {
            lastNonSettingsTab = selectedTab
        }
    }

    func tabBarController(_ tabBarController: UITabBarController, displayedViewControllersFor tab: UITab,
                          proposedViewControllers: [UIViewController]) -> [UIViewController] {
        // Called once per level of the selected tree. With the sidebar showing, the group level
        // (the Projects list) is dropped so Project Home becomes the root (§3.3).
        if tab === projectsGroup, isSidebarShowing, projectsGroup.selectedChild != nil {
            return []
        }
        return proposedViewControllers
    }

    func tabBarController(_ tabBarController: UITabBarController, displayOrderDidChangeFor group: UITabGroup) {
        guard group === projectsGroup else { return }
        let ids = group.displayOrder.compactMap { Self.projectID(forTabIdentifier: $0.identifier) }
        store.setProjectOrder(ids, undoManager: undoManager)
    }

    // MARK: - UITabBarController.Sidebar.Delegate

    func tabBarController(_ tabBarController: UITabBarController, sidebarVisibilityWillChange sidebar: UITabBarController.Sidebar,
                          animator: any UITabBarController.Sidebar.Animating) {
        animator.addCompletion { [weak self] in
            UserDefaults.standard.set(sidebar.isHidden, forKey: Self.sidebarHiddenKey)
            self?.updateProjectsStackForSidebar()
        }
    }

    /// Tints each project's symbol with the project colour (§3.3). The item-request hook covers
    /// first display; the update hook covers state changes and `reconfigureItem(for:)`.
    func tabBarController(_ tabBarController: UITabBarController, sidebar: UITabBarController.Sidebar,
                          itemFor request: UITabSidebarItem.Request) -> UITabSidebarItem {
        let item = UITabSidebarItem(request: request)
        tintProjectSymbol(item)
        return item
    }

    func tabBarController(_ tabBarController: UITabBarController, sidebar: UITabBarController.Sidebar, update item: UITabSidebarItem) {
        tintProjectSymbol(item)
    }

    private func tintProjectSymbol(_ item: UITabSidebarItem) {
        guard case .tab(let tab) = item.content,
              let projectID = Self.projectID(forTabIdentifier: tab.identifier),
              let project = store.project(projectID) else { return }
        var content = item.defaultContentConfiguration()
        content.imageProperties.tintColor = project.color.uiColor
        item.contentConfiguration = content
    }

    /// Edit Project… and Archive Project on a project row (§3.3).
    func tabBarController(_ tabBarController: UITabBarController, sidebar: UITabBarController.Sidebar,
                          contextMenuConfigurationFor tab: UITab) -> UIContextMenuConfiguration? {
        guard let projectID = Self.projectID(forTabIdentifier: tab.identifier) else { return nil }
        return UIContextMenuConfiguration(actionProvider: { [weak self] _ in
            UIMenu(children: [
                UIAction(title: "Edit Project…", image: UIImage(systemName: "pencil")) { _ in
                    self?.presentProjectEditor(projectID: projectID)
                },
                UIAction(title: "Archive Project", image: UIImage(systemName: "archivebox")) { _ in
                    self?.store.archiveProject(projectID, undoManager: self?.undoManager)
                },
            ])
        })
    }
}
