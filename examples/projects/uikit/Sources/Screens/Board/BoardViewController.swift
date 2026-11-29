import UIKit

/// A project's work by status in three columns (§4.9).
/// Placeholder until M3: navigation works, the screen itself comes later.
final class BoardViewController: UIViewController {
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
        title = "Board"
        navigationItem.largeTitleDisplayMode = .never
        view.backgroundColor = .systemGroupedBackground
    }

    override func updateContentUnavailableConfiguration(using state: UIContentUnavailableConfigurationState) {
        var configuration = UIContentUnavailableConfiguration.empty()
        configuration.image = UIImage(systemName: "rectangle.split.3x1")
        configuration.text = "Board"
        configuration.secondaryText = "Arrives in milestone M3."
        contentUnavailableConfiguration = configuration
    }
}
