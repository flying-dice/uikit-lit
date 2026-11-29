import UIKit

/// Read a page, and edit it in place (§4.14).
/// Placeholder until M4: navigation works, the screen itself comes later.
final class PageViewController: UIViewController {
    let pageID: UUID
    private let store = Store.shared

    init(pageID: UUID) {
        self.pageID = pageID
        super.init(nibName: nil, bundle: nil)
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) is not used")
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        title = store.page(pageID)?.title
        navigationItem.largeTitleDisplayMode = .never
        view.backgroundColor = .systemBackground
    }

    /// `lastViewedAt` is set when the page appears in read mode (§4.14.2); it drives Recent.
    /// The screen takes first responder when it appears, so its key commands and the root's
    /// ⌘Z / shake to undo (§4.1.7) have a responder chain to travel.
    override var canBecomeFirstResponder: Bool { true }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        becomeFirstResponder()
        store.markPageViewed(pageID)
    }

    override func updateContentUnavailableConfiguration(using state: UIContentUnavailableConfigurationState) {
        var configuration = UIContentUnavailableConfiguration.empty()
        configuration.image = UIImage(systemName: "doc.text")
        configuration.text = store.page(pageID)?.title
        configuration.secondaryText = "Arrives in milestone M4."
        contentUnavailableConfiguration = configuration
    }
}
