import UIKit

/// Find any issue or page in any active project (§4.16).
/// Placeholder until M5: the tab, large title, search bar and the no-query empty state.
final class SearchViewController: UIViewController {
    private let searchController = UISearchController(searchResultsController: nil)

    override func viewDidLoad() {
        super.viewDidLoad()
        title = "Search"
        // A tab root: `.automatic` (§7.3) resolves to inline on iPadOS 18 with `.tabSidebar`; see NOTES.md.
        navigationItem.largeTitleDisplayMode = .always
        view.backgroundColor = .systemBackground
        searchController.obscuresBackgroundDuringPresentation = false
        searchController.searchBar.placeholder = "Issues and Pages"
        searchController.searchBar.scopeButtonTitles = ["All", "Issues", "Pages"]
        searchController.scopeBarActivation = .onSearchActivation
        navigationItem.searchController = searchController
        navigationItem.hidesSearchBarWhenScrolling = false
        navigationItem.preferredSearchBarPlacement = .stacked
    }

    override func updateContentUnavailableConfiguration(using state: UIContentUnavailableConfigurationState) {
        var configuration = UIContentUnavailableConfiguration.empty()
        configuration.image = UIImage(systemName: "magnifyingglass")
        configuration.text = "Search Projects"
        configuration.secondaryText = "Find issues and pages across all your projects."
        contentUnavailableConfiguration = configuration
    }
}
