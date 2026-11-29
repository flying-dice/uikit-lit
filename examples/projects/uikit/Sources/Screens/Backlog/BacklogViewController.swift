import UIKit

/// The ranked list of open issues (§4.8).
/// Placeholder until M2: navigation works, the screen itself comes later.
final class BacklogViewController: UIViewController {
    let projectID: UUID
    private let store = Store.shared

    init(projectID: UUID) {
        self.projectID = projectID
        super.init(nibName: nil, bundle: nil)
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) is not used")
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        title = "Backlog"
        navigationItem.largeTitleDisplayMode = .automatic
        view.backgroundColor = .systemBackground
    }

    override func updateContentUnavailableConfiguration(using state: UIContentUnavailableConfigurationState) {
        var configuration = UIContentUnavailableConfiguration.empty()
        configuration.image = UIImage(systemName: "list.number")
        configuration.text = "Backlog"
        configuration.secondaryText = "Arrives in milestone M2."
        contentUnavailableConfiguration = configuration
    }
}
