import {
  IndexPath, UIApplication, UICollectionView, UIListContentConfiguration, UINavigationController, UISegmentedControl, UIView, UserDefaults,
  type UIBarButtonItem, type UICollectionViewListCell, type UIPresentable, type UITraitCollection, type UIViewController,
} from 'uikit-lit';
import type { UUID } from '../Model/StoreDocument.js';
import { SheetPresentation } from '../Shared/SheetPresentation.js';
import { PageMenu } from '../Shared/PageMenu.js';
import { RecentSearches } from '../Shared/RecentSearches.js';
import { SearchScope } from '../Store/SearchEngine.js';
import { SearchViewController } from '../Screens/Search/SearchViewController.js';
import { IssueEditorViewController } from '../Screens/IssueEditor/IssueEditorViewController.js';
import { Store } from '../Store/Store.js';
import { IssueDraft } from '../Model/IssueDraft.js';
import { IssueFilter } from '../Model/IssueFilter.js';
import { IssueStatus } from '../Model/IssueStatus.js';
import { IssueType } from '../Model/IssueType.js';
import { ProjectColor } from '../Model/ProjectColor.js';
import type { RootTabBarController } from './RootTabBarController.js';
import { IssueDetailViewController } from '../Screens/IssueDetail/IssueDetailViewController.js';
import { PageViewController } from '../Screens/Page/PageViewController.js';
import { ProjectHomeViewController } from '../Screens/ProjectHome/ProjectHomeViewController.js';
import { BoardViewController } from '../Screens/Board/BoardViewController.js';
import { BacklogViewController } from '../Screens/Backlog/BacklogViewController.js';
import { PagesViewController } from '../Screens/Pages/PagesViewController.js';
import { PeopleViewController } from '../Screens/People/PeopleViewController.js';
import { LabelsViewController } from '../Screens/Labels/LabelsViewController.js';
import { ArchivedProjectsViewController } from '../Screens/ArchivedProjects/ArchivedProjectsViewController.js';

/**
 * Development hook for screenshots: drives the app into a documented state at launch through
 * the same calls a tap would make. Not user-facing.
 *
 *     ?route=project%3DMOB%2Cpush%3Dboard          (Swift: -route "project=MOB,push=board")
 *
 * Steps, comma-separated, run 0.6 s apart: `sidebar=hidden|visible`, `projects`,
 * `project=<KEY>`, `recent`, `search`, `settings` (tab or sheet), `settings-sheet`,
 * `editor=new|<KEY>`, `push=board|backlog|pages|people|labels|archived`,
 * `issue=<KEY-N>`, `page=<title>`, `edit-list`, `archive=<KEY>`, `undo`, `erase`, `restore`, `back`, `dump`,
 * `new-issue`, `edit-issue=<KEY-N>`, `tap=<row text>` (primary action of the visible row with that text),
 * `bar=<accessibility label or title>` (primary action of a bar button), `select=<count>` (first rows),
 * `segment=<index>` (a segment of the compact board title), `edit-page` (the top page into edit mode),
 * `move-page=<title>` (the Move Page sheet), `new-page=<title>` (an empty top-level page, in read mode),
 * `query=<text>[|issues|pages]` (types into Search), `recent-searches=<a|b>` (seeds recent searches),
 * `new-issue-anywhere` (the New Issue sheet with its Project row), `new-project=<KEY>` (an empty project "Garden",
 * selected), `add-issue=<title>` (a To Do task in the current project), `filter=<person>` (the Board and Backlog
 * filters of the current project, set to one assignee), `clear=labels|people`, `detent=large|medium` (the sheet on
 * top), `scroll=bottom` (the top list). The parity screenshot set (`examples/projects/parity/uikit/manifest.json`) is built from these steps.
 * (`orientation=` is the simulator's Rotate button on the web: apps can't rotate the page.)
 *
 * `?resetStore=YES` replaces the store with fresh sample data before the UI loads (UI tests).
 */
export abstract class LaunchRoute {
  static prepareStore() {
    if (!UserDefaults.standard.bool('resetStore')) return;
    Store.shared.eraseAllData({ undoManager: null });
    Store.shared.restoreSampleData({ undoManager: null });
    RecentSearches.clear();
    // Per-project UI state (§2.9) is keyed by project IDs that the reset just replaced.
    const defaults = UserDefaults.standard;
    for (const key of Object.keys(defaults.dictionaryRepresentation())) {
      if (['board.filter.', 'backlog.filter.', 'pages.expanded.', 'issueEditor.lastProject'].some((prefix) => key.startsWith(prefix))) {
        defaults.removeObject(key);
      }
    }
  }

  static apply(root: RootTabBarController) {
    const route = UserDefaults.standard.string('route');
    if (!route) return;
    const steps = route.split(',').map((step) => step.trim());
    steps.forEach((step, index) => {
      setTimeout(() => {
        LaunchRoute.perform(step, root);
      }, (0.8 + index * 0.6) * 1000);
    });
  }

  private static perform(step: string, root: RootTabBarController) {
    const store = Store.shared;
    const [name, value = ''] = step.split(/=(.*)/);
    console.log(`[route] ${step}`);
    switch (name) {
      case 'sidebar':
        root.sidebar.isHidden = value === 'hidden';
        break;
      case 'projects':
        root.showProjectsList();
        break;
      case 'project': {
        const project = store.activeProjects.find((p) => p.key === value);
        if (project) root.showProject(project.id);
        break;
      }
      case 'recent':
        root.showRecent();
        break;
      case 'search':
        root.showSearch();
        break;
      case 'settings':
        root.showSettings();
        break;
      case 'settings-sheet':
        root.presentSettingsSheet(root);
        break;
      case 'editor': {
        const project = store.activeProjects.find((p) => p.key === value);
        root.presentProjectEditor(project?.id ?? null);
        break;
      }
      case 'push':
        LaunchRoute.push(value, root);
        break;
      case 'issue': {
        const issue = store.document.issues.find((i) => store.key(i) === value);
        if (issue) void LaunchRoute.topNavigationController(root)?.pushViewController(new IssueDetailViewController(issue.id), true);
        break;
      }
      case 'page': {
        const page = store.document.pages.find((p) => p.title === value);
        if (page) void LaunchRoute.topNavigationController(root)?.pushViewController(new PageViewController({ pageID: page.id }), true);
        break;
      }
      case 'edit-list':
        LaunchRoute.topNavigationController(root)?.topViewController?.setEditing(true, true);
        break;
      case 'archive': {
        const project = store.activeProjects.find((p) => p.key === value);
        if (project) store.archiveProject(project.id, { undoManager: root.undoManager });
        break;
      }
      case 'undo': {
        // What Edit ▸ Undo (⌘Z) does: `undo:` to the first responder, up the chain to the root.
        const handled = UIApplication.shared.sendAction('undo', { to: null, from: null, for: null });
        console.log(`[route] undo handled by the responder chain: ${handled}`);
        break;
      }
      case 'new-issue': {
        const projectID = LaunchRoute.currentProjectID(root) ?? store.activeProjects[0]?.id ?? null;
        if (projectID) {
          SheetPresentation.present(new IssueEditorViewController({ projectID }), { from: LaunchRoute.topViewController(root) });
        }
        break;
      }
      case 'new-issue-anywhere':
        // The global ⌘N outside a project: the editor asks for a project.
        SheetPresentation.present(new IssueEditorViewController({ projectID: null }), { from: LaunchRoute.topViewController(root) });
        break;
      case 'edit-issue': {
        const issue = store.document.issues.find((i) => store.key(i) === value);
        if (issue) {
          SheetPresentation.present(new IssueEditorViewController({ projectID: issue.projectId, issueID: issue.id }), { from: LaunchRoute.topViewController(root) });
        }
        break;
      }
      case 'tap':
        LaunchRoute.tapRow(value, root);
        break;
      case 'bar': {
        const viewController = LaunchRoute.topNavigationController(root)?.topViewController ?? null;
        const items = viewController ? [...viewController.navigationItem.rightBarButtonItems, ...viewController.navigationItem.leftBarButtonItems] as UIBarButtonItem[] : [];
        const item = items.find((i) => i.accessibilityLabel === value || i.title === value);
        item?.primaryAction?.performWithSender(null, { target: null });
        break;
      }
      case 'new-page': {
        const projectID = LaunchRoute.currentProjectID(root) ?? store.activeProjects[0]?.id ?? null;
        if (projectID) {
          const id = store.createPage({ in: projectID, parentID: null, title: value, undoManager: null });
          void LaunchRoute.topNavigationController(root)?.pushViewController(new PageViewController({ pageID: id }), true);
        }
        break;
      }
      case 'edit-page':
        LaunchRoute.topViewController(root).setEditing(true, false);
        break;
      case 'move-page': {
        const page = store.document.pages.find((p) => p.title === value);
        if (page) PageMenu.presentMoveSheet(page.id, { from: LaunchRoute.topViewController(root) });
        break;
      }
      case 'query': {
        // Types into the Search field (`query=offline`, optionally `|issues` / `|pages` for the scope).
        const parts = value.split('|');
        const navigationController = root.selectedViewController;
        const search = navigationController instanceof UINavigationController ? navigationController.viewControllers[0] : null;
        const controller = search instanceof SearchViewController ? search.navigationItem.searchController : null;
        if (!controller) break;
        controller.isActive = true;
        controller.searchBar.text = parts[0] ?? '';
        const scope = parts.length > 1 ? SearchScope.allCases.find((s) => SearchScope.title(s).toLowerCase() === parts[1]) : undefined;
        if (scope !== undefined) controller.searchBar.selectedScopeButtonIndex = SearchScope.rawValue(scope);
        controller.searchResultsUpdater?.updateSearchResults(controller);
        // UIKit's results screen takes over and the field has resigned by the capture; the tab's own focus (set before the query
        // arrived) would otherwise keep the reserved keyboard up and centre the empty state above it.
        if (parts[0]) controller.searchBar.searchTextField?.resignFirstResponder();
        break;
      }
      case 'recent-searches':
        for (const query of value.split('|')) RecentSearches.add(query);
        break;
      case 'segment': {
        // A tap on a segment of the top screen's segmented title (the compact board).
        const titleView = LaunchRoute.topViewController(root).navigationItem.titleView;
        const control = titleView instanceof UISegmentedControl ? titleView : null;
        const index = Number.parseInt(value, 10) || 0;
        if (control) control.selectedSegmentIndex = index;
        control?.actionForSegment(index)?.performWithSender(control, { target: null });
        break;
      }
      case 'select': {
        const collectionView = LaunchRoute.topCollectionView(root);
        if (!collectionView) break;
        for (let item = 0; item < (Number.parseInt(value, 10) || 1); item++) {
          const indexPath = new IndexPath(0, item);
          collectionView.selectItem(indexPath, { animated: false, scrollPosition: [] });
          collectionView.delegate?.didSelectItemAt?.(collectionView, indexPath);
        }
        break;
      }
      case 'erase':
        store.eraseAllData({ undoManager: null });
        break;
      case 'restore':
        store.restoreSampleData({ undoManager: null });
        break;
      case 'back':
        void LaunchRoute.topNavigationController(root)?.popViewController(true);
        break;
      case 'new-project': {
        const id = store.createProject({ name: 'Garden', key: value, summary: '', symbolName: 'leaf', color: ProjectColor.green, undoManager: null });
        root.showProject(id);
        break;
      }
      case 'add-issue': {
        const projectID = LaunchRoute.currentProjectID(root) ?? root.currentProjectID;
        if (projectID) store.createIssue({ in: projectID, draft: new IssueDraft({ type: IssueType.task, title: value, status: IssueStatus.todo }), undoManager: null });
        break;
      }
      case 'filter': {
        const projectID = LaunchRoute.currentProjectID(root) ?? root.currentProjectID;
        const person = store.document.people.find((p) => p.name === value);
        if (projectID && person) {
          const filter = new IssueFilter();
          filter.assignee = { person: person.id };
          filter.save(BoardViewController.filterKey(projectID));
          filter.save(BacklogViewController.filterKey(projectID));
        }
        break;
      }
      case 'clear':
        if (value === 'labels') {
          for (const label of store.document.labels) store.deleteLabel(label.id, { undoManager: null });
        } else if (value === 'people') {
          for (const person of store.document.people) store.deletePerson(person.id, { undoManager: null });
        }
        break;
      case 'scroll': {
        // `scroll=bottom`: the top screen's list, scrolled to its end.
        // Twice, because self-sizing rows replace their estimated heights once they're on screen.
        const collectionView = LaunchRoute.topCollectionView(root);
        if (collectionView && collectionView.numberOfSections > 0) {
          const section = collectionView.numberOfSections - 1;
          const item = collectionView.numberOfItems(section) - 1;
          for (let pass = 0; pass < 2 && item >= 0; pass++) {
            collectionView.scrollToItem(new IndexPath(section, item), { at: 'bottom', animated: false });
            collectionView.layoutIfNeeded();
          }
        }
        break;
      }
      case 'detent': {
        type Presentable = UIPresentable & { presentedViewController: UIPresentable | null; traitCollection: UITraitCollection };
        let top = root as unknown as Presentable;
        while (top.presentedViewController) top = top.presentedViewController as Presentable;
        // A popover adapts to a sheet in compact width; its detents live on the adaptive controller.
        const sheet = top.traitCollection.horizontalSizeClass === 'compact' && top.modalPresentationStyle === 'popover'
          ? top.popoverPresentationController.adaptiveSheetPresentationController
          : top.sheetPresentationController;
        sheet.animateChanges(() => {
          sheet.selectedDetentIdentifier = value === 'large' ? 'large' : 'medium';
        });
        break;
      }
      case 'dump': {
        const navigationController = root.selectedViewController instanceof UINavigationController ? root.selectedViewController : null;
        const stack = navigationController?.viewControllers.map((vc) => vc.constructor.name) ?? [];
        console.log(`[route] dump: tab=${root.selectedTab?.identifier ?? 'nil'} stack=${JSON.stringify(stack)} `
          + `sidebarHidden=${root.sidebar.isHidden} sizeClass=${root.traitCollection.horizontalSizeClass} `
          + `tabBarHidden=${root.isTabBarHidden}`);
        break;
      }
      default:
        console.log(`[route] unknown step ${step}`);
    }
  }

  private static push(destination: string, root: RootTabBarController) {
    const navigationController = LaunchRoute.topNavigationController(root);
    if (!navigationController) return;
    const projectID = navigationController.viewControllers.flatMap((vc) => (vc instanceof ProjectHomeViewController ? [vc.projectID] : [])).at(-1) ?? null;
    let viewController: UIViewController | null;
    switch (destination) {
      case 'board': viewController = projectID ? new BoardViewController(projectID) : null; break;
      case 'backlog': viewController = projectID ? new BacklogViewController(projectID) : null; break;
      case 'pages': viewController = projectID ? new PagesViewController(projectID) : null; break;
      case 'people': viewController = new PeopleViewController(); break;
      case 'labels': viewController = new LabelsViewController(); break;
      case 'archived': viewController = new ArchivedProjectsViewController(); break;
      default: viewController = null;
    }
    if (viewController) {
      void navigationController.pushViewController(viewController, true);
    }
  }

  private static topViewController(root: RootTabBarController): UIViewController {
    let top: HTMLElement & { presentedViewController: HTMLElement | null } = root;
    while (top.presentedViewController) top = top.presentedViewController as typeof top;
    if (top === root) top = (root.selectedViewController as typeof top | null) ?? root;
    return ((top instanceof UINavigationController ? top.topViewController : null) ?? top) as UIViewController;
  }

  private static currentProjectID(root: RootTabBarController): UUID | null {
    return LaunchRoute.topNavigationController(root)?.viewControllers.flatMap((vc) => (vc instanceof ProjectHomeViewController ? [vc.projectID] : [])).at(-1) ?? null;
  }

  private static topCollectionView(root: RootTabBarController): UICollectionView | null {
    const find = (view: HTMLElement): UICollectionView | null => {
      if (view instanceof UICollectionView) return view;
      for (const subview of view instanceof UIView ? view.subviews : []) {
        const found = find(subview);
        if (found) return found;
      }
      return null;
    };
    return find(LaunchRoute.topViewController(root).view);
  }

  /** Runs the collection view delegate's primary action for the visible row whose text matches. */
  private static tapRow(name: string, root: RootTabBarController) {
    const collectionView = LaunchRoute.topCollectionView(root);
    if (!collectionView) return;
    for (const indexPath of collectionView.indexPathsForVisibleItems) {
      const cell = collectionView.cellForItem(indexPath) as UICollectionViewListCell | null;
      if (!cell) continue;
      const configuration = cell.contentConfiguration;
      const text = configuration instanceof UIListContentConfiguration ? configuration.text : null;
      if (text === name || cell.accessibilityLabel?.includes(name)) {
        collectionView.delegate?.performPrimaryActionForItemAt?.(collectionView, indexPath);
        return;
      }
    }
  }

  /** The navigation controller on top: a presented sheet's, else the selected tab's. */
  private static topNavigationController(root: RootTabBarController): UINavigationController | null {
    let top: HTMLElement & { presentedViewController: HTMLElement | null } = root;
    while (top.presentedViewController) top = top.presentedViewController as typeof top;
    if (top instanceof UINavigationController) return top;
    return root.selectedViewController instanceof UINavigationController ? root.selectedViewController : null;
  }
}
