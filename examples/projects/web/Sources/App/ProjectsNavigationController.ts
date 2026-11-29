import { UINavigationController, define } from 'uikit-lit';

/**
 * The Projects group's managing navigation controller (§3.1). The tab group builds its stack
 * from the selected tab: `[ProjectsListViewController, ProjectHomeViewController]`, and
 * further pushes (Board, Backlog, Pages, …) go onto this one stack.
 */
export class ProjectsNavigationController extends UINavigationController {
  override viewDidLoad() {
    super.viewDidLoad();
    this.navigationBar.prefersLargeTitles = true;
  }
}
define('projects-projects-navigation-controller', ProjectsNavigationController);
