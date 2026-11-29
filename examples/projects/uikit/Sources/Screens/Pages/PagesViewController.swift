import UIKit

/// A project's page hierarchy (§4.13).
/// Placeholder until M4: navigation works, the screen itself comes later.
final class PagesViewController: UIViewController {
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
        title = "Pages"
        navigationItem.largeTitleDisplayMode = .automatic
        view.backgroundColor = .systemGroupedBackground
    }

    override func updateContentUnavailableConfiguration(using state: UIContentUnavailableConfigurationState) {
        var configuration = UIContentUnavailableConfiguration.empty()
        configuration.image = UIImage(systemName: "doc.on.doc")
        configuration.text = "Pages"
        configuration.secondaryText = "Arrives in milestone M4."
        contentUnavailableConfiguration = configuration
    }
}
