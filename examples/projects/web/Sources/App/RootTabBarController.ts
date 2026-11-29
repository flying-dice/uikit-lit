import {
  NotificationCenter, UIAction, UIContextMenuConfiguration, UIDevice, UIListContentConfiguration, UIMenu, UINavigationController,
  UIKeyCommand, UISearchTab, UITab, UITabBarController, UITabGroup, UITabSidebarItem, UIColor, UserDefaults, define,
  type NSNotification, type UITabBarControllerDelegate, type UITabBarControllerSidebar, type UITabBarControllerSidebarAnimating,
  type UITabBarControllerSidebarDelegate, type UITabSidebarItemRequest, type UIViewController,
} from 'uikit-lit';
import type { UUID } from '../Model/StoreDocument.js';
import type { Project } from '../Model/Project.js';
import { Store } from '../Store/Store.js';
import { PageMenu } from '../Shared/PageMenu.js';
import { SheetPresentation } from '../Shared/SheetPresentation.js';
import { ProjectsNavigationController } from './ProjectsNavigationController.js';
import { ProjectsListViewController } from '../Screens/ProjectsList/ProjectsListViewController.js';
import { ProjectHomeViewController } from '../Screens/ProjectHome/ProjectHomeViewController.js';
import { BoardViewController } from '../Screens/Board/BoardViewController.js';
import { BacklogViewController } from '../Screens/Backlog/BacklogViewController.js';
import { PagesViewController } from '../Screens/Pages/PagesViewController.js';
import { IssueEditorViewController } from '../Screens/IssueEditor/IssueEditorViewController.js';
import { RecentViewController } from '../Screens/Recent/RecentViewController.js';
import { SearchViewController } from '../Screens/Search/SearchViewController.js';
import { SettingsViewController } from '../Screens/Settings/SettingsViewController.js';
import { ProjectEditorViewController } from '../Screens/ProjectEditor/ProjectEditorViewController.js';

/**
 * The root of every scene (§3.1, §4.2): one `UITabBarController` using the iOS 18 `tabs` API
 * with `mode = .tabSidebar` on every device (D1).
 *
 * ```
 * UITabGroup "Projects"  (managing nav = ProjectsNavigationController, root = ProjectsListViewController)
 * ├─ UITab per active project → ProjectHomeViewController
 * UITab "Recent"         → UINavigationController(RecentViewController)
 * UISearchTab "Search"   → UINavigationController(SearchViewController)
 * UITab "Settings"       → UINavigationController(SettingsViewController)   (.sidebarOnly)
 * ```
 */
export class RootTabBarController extends UITabBarController implements UITabBarControllerDelegate, UITabBarControllerSidebarDelegate {
  static readonly projectsTabIdentifier = 'projects';
  static readonly recentTabIdentifier = 'recent';
  static readonly settingsTabIdentifier = 'settings';
  private static readonly projectTabPrefix = 'project.';

  static tabIdentifier(forProject: UUID): string {
    return RootTabBarController.projectTabPrefix + forProject;
  }

  static projectID(forTabIdentifier: string): UUID | null {
    if (!forTabIdentifier.startsWith(RootTabBarController.projectTabPrefix)) return null;
    return forTabIdentifier.slice(RootTabBarController.projectTabPrefix.length);
  }

  private readonly store = Store.shared;
  private readonly projectsNavigationController = new ProjectsNavigationController();
  private readonly projectsListViewController = new ProjectsListViewController();
  private projectsGroup!: UITabGroup;
  private settingsTab!: UITab;
  /**
   * Project tabs are kept and updated in place, so identifiers, selection and the
   * Project Home instances survive every rebuild.
   */
  private projectTabs = new Map<UUID, UITab>();
  private lastNonSettingsTab: UITab | null = null;
  /** §3.3: the sidebar is visible on first launch, then remembered (§2.9, UserDefaults). */
  private static readonly sidebarHiddenKey = 'sidebarHidden';

  constructor() {
    super();
    this.mode = 'tabSidebar';
    // customizationIdentifier: tab customization is deferred on both platforms by DESIGN §0.
    this.delegate = this;
    this.sidebar.delegate = this;
    this.sidebar.isHidden = UserDefaults.standard.bool(RootTabBarController.sidebarHiddenKey);
    this.tabs = this.makeTabs();
    // SDK check (§10.1): `.sidebarOnly` alone doesn't keep Settings out of the iPhone
    // bottom bar on iOS 18.2. `compactTabIdentifiers` filters the compact bar to
    // Projects · Recent · Search (D18).
    this.compactTabIdentifiers = this.tabs.filter((tab) => tab !== this.settingsTab).map((tab) => tab.identifier);
    this.updateProjectTabs();
    NotificationCenter.default.addObserver(this, { selector: this.storeDidChange, name: Store.didChangeNotification, object: this.store });
    this.registerForTraitChanges(['horizontalSizeClass'], (self) => {
      self.horizontalSizeClassDidChange();
    });
  }

  // MARK: - Undo (§4.1.7)

  /**
   * The root takes first responder so shake to undo and ⌘Z reach the window's undo manager
   * when no text field is editing.
   */
  override get canBecomeFirstResponder(): boolean { return true; }

  override viewDidAppear(animated: boolean) {
    super.viewDidAppear(animated);
    this.becomeFirstResponder();
  }

  /**
   * ⌘Z / ⇧⌘Z use the standard `undo:` / `redo:` actions: on iPad the system main menu's
   * Edit ▸ Undo owns ⌘Z and sends `undo:` up the responder chain, so a key command with a
   * private selector never fires there. On iPhone, these key commands provide the shortcut.
   *
   * §0 defers the main menu, so the app-wide commands of the §4.2 table live here and feed
   * the ⌘ HUD directly. They're validated per screen: project commands need a project on
   * show, Back needs a stack to pop, and nothing app-wide is offered while a sheet is up or
   * a page is being edited. A command the screen on show already provides (⌘N on the Board,
   * ⇧⌘N in Pages) is left out, so the HUD lists each shortcut once.
   */
  override get keyCommands(): UIKeyCommand[] {
    const undo = new UIKeyCommand({ title: this.undoManager?.undoMenuItemTitle ?? 'Undo', action: () => this.undo(null),
      input: 'z', modifierFlags: ['command'] });
    const redo = new UIKeyCommand({ title: this.undoManager?.redoMenuItemTitle ?? 'Redo', action: () => this.redo(null),
      input: 'z', modifierFlags: ['shift', 'command'] });
    if (this.presentedViewController !== null) return [undo, redo];
    const commands = [undo, redo];
    commands.push(new UIKeyCommand({ title: 'Settings…', action: () => this.settingsCommand(), input: ',', modifierFlags: ['command'] }));
    if (this.store.activeProjects.length > 0) {
      commands.push(new UIKeyCommand({ title: 'New Issue', action: () => this.newIssueCommand(), input: 'n', modifierFlags: ['command'] }));
    }
    if (this.currentProjectID !== null) {
      commands.push(new UIKeyCommand({ title: 'New Page', action: () => this.newPageCommand(), input: 'n', modifierFlags: ['shift', 'command'] }));
    }
    commands.push(new UIKeyCommand({ title: 'New Project', action: () => this.newProjectCommand(), input: 'n', modifierFlags: ['control', 'command'] }));
    if (this.currentProjectID !== null && !this.isStackLocked) {
      commands.push(...RootTabBarController.ProjectSection.allCases.map((section) =>
        new UIKeyCommand({ title: section.title, action: (command) => this.projectSectionCommand(command), input: String(section.rawValue),
          modifierFlags: ['command'] })));
    }
    const navigationController = this.selectedNavigationController;
    if (navigationController && navigationController.viewControllers.length > 1 && !this.isStackLocked) {
      commands.push(new UIKeyCommand({ title: 'Back', action: () => this.backCommand(), input: '[', modifierFlags: ['command'] }));
    }
    commands.push(new UIKeyCommand({ title: 'Search', action: () => this.searchCommand(), input: 'f', modifierFlags: ['command'] }));
    commands.push(new UIKeyCommand({ title: 'Recent', action: () => this.recentCommand(), input: 'r', modifierFlags: ['shift', 'command'] }));
    const local = new Set((this.selectedNavigationController?.topViewController?.keyCommands ?? []).map(RootTabBarController.shortcut));
    return commands.filter((command) => !local.has(RootTabBarController.shortcut(command)));
  }

  /**
   * Swift's `"\(command.modifierFlags.rawValue)-\(command.input)"`. The kit's flags are an array, so
   * they're sorted to give one key per combination, as the option set's raw value does.
   */
  private static shortcut(command: UIKeyCommand): string {
    return `${[...command.modifierFlags].sort().join('+')}-${command.input}`;
  }

  private get selectedNavigationController(): UINavigationController | null {
    const selected = this.selectedViewController;
    return selected instanceof UINavigationController ? selected : null;
  }

  /** The project on show: its tab is selected (the sidebar row, or a row of the Projects list). */
  get currentProjectID(): UUID | null {
    const tab = this.selectedTab;
    const id = tab ? RootTabBarController.projectID(tab.identifier) : null;
    if (id === null || !this.store.project(id)) return null;
    return id;
  }

  /** A page in edit mode hides the back button: leaving it has to go through Cancel or Done. */
  private get isStackLocked(): boolean {
    return this.selectedNavigationController?.topViewController?.navigationItem.hidesBackButton ?? false;
  }

  private searchCommand() {
    this.showSearch();
    const selected = this.selectedViewController;
    const navigationController = selected instanceof UINavigationController ? selected : null;
    void navigationController?.popToRootViewController(false);
    const root = navigationController?.viewControllers[0];
    (root instanceof SearchViewController ? root : null)?.focusSearchField();
  }

  private settingsCommand() { this.showSettings(); }
  private recentCommand() { this.showRecent(); }
  private newProjectCommand() { this.presentProjectEditor(null); }

  /** In a project the editor creates there; anywhere else it asks for a project (§4.11). */
  private newIssueCommand() {
    SheetPresentation.present(new IssueEditorViewController({ projectID: this.currentProjectID }), { from: this });
  }

  private newPageCommand() {
    const projectID = this.currentProjectID;
    const top = this.selectedNavigationController?.topViewController ?? null;
    if (projectID === null || !top) return;
    PageMenu.presentNewPageAlert({ in: projectID, parentID: null, from: top, store: this.store });
  }

  private backCommand() {
    void this.selectedNavigationController?.popViewController(true);
  }

  /** Pops to the project's Home, then pushes the section (§4.2). */
  private projectSectionCommand(command: UIKeyCommand) {
    const projectID = this.currentProjectID;
    const raw = /^\d+$/.test(command.input) ? Number(command.input) : null;
    const section = raw !== null ? RootTabBarController.ProjectSection.fromRawValue(raw) : null;
    const navigationController = this.selectedNavigationController;
    if (projectID === null || section === null || !navigationController) return;
    const home = navigationController.viewControllers.filter((viewController) =>
      viewController instanceof ProjectHomeViewController && viewController.projectID === projectID).at(-1);
    if (home) {
      void navigationController.popToViewController(home, section === RootTabBarController.ProjectSection.home);
    }
    let destination: UIViewController | null;
    switch (section) {
      case RootTabBarController.ProjectSection.home: destination = null; break;
      case RootTabBarController.ProjectSection.board: destination = new BoardViewController(projectID); break;
      case RootTabBarController.ProjectSection.backlog: destination = new BacklogViewController(projectID); break;
      default: destination = new PagesViewController(projectID); break;
    }
    if (destination) {
      void navigationController.pushViewController(destination, true);
    }
  }

  override canPerformAction(action: string, sender: unknown): boolean {
    switch (action) {
      case 'undo': return this.undoManager?.canUndo ?? false;
      case 'redo': return this.undoManager?.canRedo ?? false;
      default: return super.canPerformAction(action, sender);
    }
  }

  undo(_sender: unknown) { this.undoManager?.undo(); }
  redo(_sender: unknown) { this.undoManager?.redo(); }

  // MARK: - Tabs

  private makeTabs(): UITab[] {
    const list = this.projectsListViewController;
    const group = new UITabGroup({ title: 'Projects', image: 'square.stack.3d.up', identifier: RootTabBarController.projectsTabIdentifier,
      children: [], viewControllerProvider: () => list });
    group.managingNavigationController = this.projectsNavigationController;
    group.preferredPlacement = 'fixed';
    group.allowsReordering = true;
    group.sidebarActions = [
      new UIAction({ title: 'New Project', image: 'plus', handler: () => {
        this.presentProjectEditor(null);
      } }),
    ];
    this.projectsGroup = group;

    const recent = new UITab({ title: 'Recent', image: 'clock', identifier: RootTabBarController.recentTabIdentifier, viewControllerProvider: () =>
      RootTabBarController.tabNavigationController(new RecentViewController()) });
    recent.preferredPlacement = 'default';

    const search = new UISearchTab(() =>
      RootTabBarController.tabNavigationController(new SearchViewController()));
    search.preferredPlacement = 'pinned';

    const settings = new UITab({ title: 'Settings', image: 'gearshape', identifier: RootTabBarController.settingsTabIdentifier, viewControllerProvider: () =>
      RootTabBarController.tabNavigationController(new SettingsViewController({ showsDoneButton: false })) });
    settings.preferredPlacement = 'sidebarOnly';
    this.settingsTab = settings;

    return [group, recent, search, settings];
  }

  private static tabNavigationController(root: UIViewController): UINavigationController {
    const navigationController = new UINavigationController(root);
    navigationController.navigationBar.prefersLargeTitles = true;
    return navigationController;
  }

  private makeProjectTab(project: Project): UITab {
    const projectID = project.id;
    const tab = new UITab({ title: project.name, image: project.symbolName, identifier: RootTabBarController.tabIdentifier(projectID), viewControllerProvider: () =>
      new ProjectHomeViewController(projectID) });
    tab.preferredPlacement = 'optional';
    return tab;
  }

  /** Rebuilds the group's children from the store with stable identifiers (§3.1). */
  private updateProjectTabs() {
    const projects = this.store.activeProjects;
    const oldChildren = this.projectsGroup.childTabs;
    const selectedProjectID = this.selectedTab ? RootTabBarController.projectID(this.selectedTab.identifier) : null;

    const children: UITab[] = [];
    for (const project of projects) {
      const tab = this.projectTabs.get(project.id) ?? this.makeProjectTab(project);
      tab.title = project.name;
      tab.subtitle = project.key;
      tab.image = project.symbolName;
      const overdue = this.store.overdueCount(project.id);
      tab.badgeValue = overdue > 0 ? String(overdue) : null;
      this.projectTabs.set(project.id, tab);
      children.push(tab);
    }
    const activeIDs = new Set(projects.map((p) => p.id));
    for (const id of [...this.projectTabs.keys()]) {
      if (!activeIDs.has(id)) this.projectTabs.delete(id);
    }

    if (children.map((t) => t.identifier).join('\n') !== oldChildren.map((t) => t.identifier).join('\n')) {
      this.projectsGroup.childTabs = children;
      this.projectsGroup.displayOrderIdentifiers = children.map((t) => t.identifier);
    }

    // §3.6: archiving the selected project selects the next project tab, or the Projects list.
    if (selectedProjectID && !activeIDs.has(selectedProjectID)) {
      const oldIndex = Math.max(0, oldChildren.findIndex((t) => t.identifier === RootTabBarController.tabIdentifier(selectedProjectID)));
      if (children.length === 0) {
        this.showProjectsList();
      } else {
        this.selectedTab = children[Math.min(oldIndex, children.length - 1)];
      }
    }

    for (const tab of children) {
      this.sidebar.reconfigureItem(tab);
    }
    this.updateSidebarFooter();
  }

  /** "On This Device · 3 projects" (§4.2). The SDK has a footer slot. */
  private updateSidebarFooter() {
    const content = UIListContentConfiguration.cell();
    content.image = UIDevice.current.userInterfaceIdiom === 'pad' ? 'ipad' : 'iphone';
    content.text = 'On This Device';
    const count = this.store.activeProjects.length;
    content.secondaryText = count === 1 ? '1 project' : `${count} projects`;
    content.secondaryTextProperties.color = UIColor.secondaryLabel;
    this.sidebar.footerContentConfiguration = content;
  }

  private storeDidChange(_notification: NSNotification) {
    this.updateProjectTabs();
  }

  // MARK: - Navigation

  /** Selects the project's tab; the managing navigation controller shows its Project Home. */
  showProject(projectID: UUID) {
    const tab = this.projectTabs.get(projectID);
    if (!tab) return;
    this.selectedTab = tab;
  }

  showProjectsList() {
    this.selectedTab = this.projectsGroup;
    void this.projectsNavigationController.popToRootViewController(false);
  }

  showRecent() {
    this.selectedTab = this.tab(RootTabBarController.recentTabIdentifier);
  }

  showSearch() {
    this.selectedTab = this.tabs.find((tab) => tab instanceof UISearchTab) ?? null;
  }

  /** Settings is the sidebar tab when the sidebar is showing, a sheet otherwise (D18). */
  showSettings() {
    if (this.isSidebarShowing) {
      this.selectedTab = this.settingsTab;
    } else {
      this.presentSettingsSheet(this);
    }
  }

  presentSettingsSheet(presenter: UIViewController | UITabBarController) {
    SheetPresentation.present(new SettingsViewController({ showsDoneButton: true }), { from: presenter, prefersLargeTitles: true });
  }

  presentProjectEditor(projectID: UUID | null) {
    SheetPresentation.present(new ProjectEditorViewController(projectID), { from: this });
  }

  private get isSidebarShowing(): boolean {
    return this.traitCollection.horizontalSizeClass === 'regular' && !this.sidebar.isHidden;
  }

  // MARK: - Size-class changes (§3.4)

  private horizontalSizeClassDidChange() {
    // Settings is sidebar-only: in compact, go back to the previous tab and present nothing.
    if (this.traitCollection.horizontalSizeClass === 'compact' && this.selectedTab === this.settingsTab) {
      this.selectedTab = this.lastNonSettingsTab ?? this.projectsGroup;
    }
    this.updateProjectsStackForSidebar();
  }

  /**
   * With the sidebar visible, the sidebar is the list, so Project Home is the stack's root.
   * In compact and floating-bar modes the Projects list is the root again. The same view
   * controller instances stay on screen either way.
   */
  private updateProjectsStackForSidebar() {
    const list = this.projectsListViewController;
    const stack = this.projectsNavigationController.viewControllers;
    if (this.isSidebarShowing) {
      if (!(stack.length > 1 && stack[0] === list)) return;
      stack.shift();
    } else {
      if (!(stack.length && stack[0] !== list)) return;
      stack.unshift(list);
    }
    this.projectsNavigationController.setViewControllers(stack, false);
  }

  // MARK: - UITabBarControllerDelegate

  didSelectTab(_tabBarController: UITabBarController, selectedTab: UITab, _previousTab: UITab | null) {
    if (selectedTab !== this.settingsTab) {
      this.lastNonSettingsTab = selectedTab;
    }
  }

  displayedViewControllersFor(_tabBarController: UITabBarController, tab: UITab, proposedViewControllers: HTMLElement[]): HTMLElement[] {
    // Called once per level of the selected tree. With the sidebar showing, the group level
    // (the Projects list) is dropped so Project Home becomes the root (§3.3).
    if (tab === this.projectsGroup && this.isSidebarShowing && this.projectsGroup.selectedChild !== null) {
      return [];
    }
    return proposedViewControllers;
  }

  displayOrderDidChangeFor(_tabBarController: UITabBarController, group: UITabGroup) {
    if (group !== this.projectsGroup) return;
    const ids = group.displayOrder.flatMap((tab) => RootTabBarController.projectID(tab.identifier) ?? []);
    this.store.setProjectOrder(ids, { undoManager: this.undoManager });
  }

  // MARK: - UITabBarController.Sidebar.Delegate

  sidebarVisibilityWillChange(_tabBarController: UITabBarController, sidebar: UITabBarControllerSidebar, animator: UITabBarControllerSidebarAnimating) {
    animator.addCompletion(() => {
      UserDefaults.standard.set(sidebar.isHidden, { forKey: RootTabBarController.sidebarHiddenKey });
      this.updateProjectsStackForSidebar();
    });
  }

  /**
   * Tints each project's symbol with the project colour (§3.3). The item-request hook covers
   * first display; the update hook covers state changes and `reconfigureItem(for:)`.
   */
  itemFor(_tabBarController: UITabBarController, _sidebar: UITabBarControllerSidebar, request: UITabSidebarItemRequest): UITabSidebarItem {
    const item = new UITabSidebarItem(request);
    this.tintProjectSymbol(item);
    return item;
  }

  updateItem(_tabBarController: UITabBarController, _sidebar: UITabBarControllerSidebar, item: UITabSidebarItem) {
    this.tintProjectSymbol(item);
  }

  private tintProjectSymbol(item: UITabSidebarItem) {
    if (item.content.kind !== 'tab') return;
    const projectID = RootTabBarController.projectID(item.content.tab.identifier);
    const project = projectID ? this.store.project(projectID) : null;
    if (!project) return;
    const content = item.defaultContentConfiguration();
    content.imageProperties.tintColor = project.color.uiColor;
    item.contentConfiguration = content;
  }

  /** Edit Project… and Archive Project on a project row (§3.3). */
  contextMenuConfigurationFor(_tabBarController: UITabBarController, _sidebar: UITabBarControllerSidebar, tab: UITab): UIContextMenuConfiguration | null {
    const projectID = RootTabBarController.projectID(tab.identifier);
    if (!projectID) return null;
    return new UIContextMenuConfiguration({ actionProvider: () => new UIMenu({ children: [
      new UIAction({ title: 'Edit Project…', image: 'pencil', handler: () => {
        this.presentProjectEditor(projectID);
      } }),
      new UIAction({ title: 'Archive Project', image: 'archivebox', handler: () => {
        this.store.archiveProject(projectID, { undoManager: this.undoManager });
      } }),
    ] }) });
  }
}

// `RootTabBarController.ProjectSection` lives on the class so it reads as in Swift.
// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace RootTabBarController {
  /** Project Home / Board / Backlog / Pages on ⌘0 / ⌘1 / ⌘2 / ⌘3 (§4.2 View). */
  export class ProjectSection {
    static readonly home = new ProjectSection(0);
    static readonly board = new ProjectSection(1);
    static readonly backlog = new ProjectSection(2);
    static readonly pages = new ProjectSection(3);
    static readonly allCases: readonly ProjectSection[] = [ProjectSection.home, ProjectSection.board, ProjectSection.backlog, ProjectSection.pages];

    private constructor(readonly rawValue: number) {}
    /** ProjectSection(rawValue:) */
    static fromRawValue(rawValue: number): ProjectSection | null { return ProjectSection.allCases.find((c) => c.rawValue === rawValue) ?? null; }

    get title(): string {
      switch (this) {
        case ProjectSection.home: return 'Project Home';
        case ProjectSection.board: return 'Board';
        case ProjectSection.backlog: return 'Backlog';
        default: return 'Pages';
      }
    }
  }
}
define('projects-root-tab-bar-controller', RootTabBarController);
