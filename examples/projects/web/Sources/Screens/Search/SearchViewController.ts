import { UIColor, UIContentUnavailableConfiguration, UISearchController, UIViewController, define, type UIContentUnavailableConfigurationState } from 'uikit-lit';

/**
 * Find any issue or page in any active project (§4.16).
 * Placeholder until M5: the tab, large title, search bar and the no-query empty state.
 */
export class SearchViewController extends UIViewController {
  private readonly searchController = new UISearchController(null);

  /**
   * The screen takes first responder when it appears, so its key commands and the root's
   * ⌘Z / shake to undo (§4.1.7) have a responder chain to travel.
   */
  override get canBecomeFirstResponder(): boolean { return true; }

  override viewDidAppear(animated: boolean) {
    super.viewDidAppear(animated);
    this.becomeFirstResponder();
  }

  override viewDidLoad() {
    super.viewDidLoad();
    this.title = 'Search';
    // A tab root: `.automatic` (§7.3) resolves to inline on iPadOS 18 with `.tabSidebar`; see NOTES.md.
    this.navigationItem.largeTitleDisplayMode = 'always';
    this.view.backgroundColor = UIColor.systemBackground;
    this.searchController.obscuresBackgroundDuringPresentation = false;
    this.searchController.searchBar.placeholder = 'Issues and Pages';
    this.searchController.searchBar.scopeButtonTitles = ['All', 'Issues', 'Pages'];
    this.searchController.scopeBarActivation = 'onSearchActivation';
    this.navigationItem.searchController = this.searchController;
    this.navigationItem.hidesSearchBarWhenScrolling = false;
    this.navigationItem.preferredSearchBarPlacement = 'stacked';
  }

  override updateContentUnavailableConfiguration(_state: UIContentUnavailableConfigurationState) {
    const configuration = UIContentUnavailableConfiguration.empty();
    configuration.image = 'magnifyingglass';
    configuration.text = 'Search Projects';
    configuration.secondaryText = 'Find issues and pages across all your projects.';
    this.contentUnavailableConfiguration = configuration;
  }
}
define('projects-search-view-controller', SearchViewController);
