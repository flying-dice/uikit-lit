import UIKit

/// The Projects group's managing navigation controller (§3.1). The tab group builds its stack
/// from the selected tab: `[ProjectsListViewController, ProjectHomeViewController]`, and
/// further pushes (Board, Backlog, Pages, …) go onto this one stack.
final class ProjectsNavigationController: UINavigationController {
    override func viewDidLoad() {
        super.viewDidLoad()
        navigationBar.prefersLargeTitles = true
    }
}
