import { UIApplication, UINavigationController, UserDefaults, type UIViewController } from 'uikit-lit';
import { Store } from '../Store/Store.js';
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
 * `issue=<KEY-N>`, `page=<title>`, `edit-list`, `archive=<KEY>`, `undo`, `erase`, `restore`, `back`, `dump`.
 * (`orientation=` is the simulator's Rotate button on the web: apps can't rotate the page.)
 *
 * `?resetStore=YES` replaces the store with fresh sample data before the UI loads (UI tests).
 */
export abstract class LaunchRoute {
  static prepareStore() {
    if (!UserDefaults.standard.bool('resetStore')) return;
    Store.shared.eraseAllData({ undoManager: null });
    Store.shared.restoreSampleData({ undoManager: null });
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
        if (page) void LaunchRoute.topNavigationController(root)?.pushViewController(new PageViewController(page.id), true);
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
      case 'erase':
        store.eraseAllData({ undoManager: null });
        break;
      case 'restore':
        store.restoreSampleData({ undoManager: null });
        break;
      case 'back':
        void LaunchRoute.topNavigationController(root)?.popViewController(true);
        break;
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

  /** The navigation controller on top: a presented sheet's, else the selected tab's. */
  private static topNavigationController(root: RootTabBarController): UINavigationController | null {
    let top: HTMLElement & { presentedViewController: HTMLElement | null } = root;
    while (top.presentedViewController) top = top.presentedViewController as typeof top;
    if (top instanceof UINavigationController) return top;
    return root.selectedViewController instanceof UINavigationController ? root.selectedViewController : null;
  }
}
