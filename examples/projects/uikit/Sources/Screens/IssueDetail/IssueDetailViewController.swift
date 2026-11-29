import UIKit

/// Read an issue and change its fields at once (§4.10).
/// Placeholder until M2: navigation works, the screen itself comes later.
final class IssueDetailViewController: UIViewController {
    let issueID: UUID
    private let store = Store.shared

    init(issueID: UUID) {
        self.issueID = issueID
        super.init(nibName: nil, bundle: nil)
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) is not used")
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        title = store.issue(issueID).map(store.key(for:))
        navigationItem.largeTitleDisplayMode = .never
        view.backgroundColor = .systemGroupedBackground
    }

    /// `lastViewedAt` is set in `viewDidAppear` (§4.10); it drives Recent.
    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        store.markIssueViewed(issueID)
    }

    override func updateContentUnavailableConfiguration(using state: UIContentUnavailableConfigurationState) {
        var configuration = UIContentUnavailableConfiguration.empty()
        configuration.image = UIImage(systemName: "checkmark.square")
        configuration.text = store.issue(issueID)?.title
        configuration.secondaryText = "Arrives in milestone M2."
        contentUnavailableConfiguration = configuration
    }
}
