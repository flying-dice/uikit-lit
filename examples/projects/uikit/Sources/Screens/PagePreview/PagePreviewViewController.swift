import UIKit

/// The context-menu preview for a page (§4.13): the page rendered read-only, 340 × 440 pt
/// (iPhone: screen width minus 32).
final class PagePreviewViewController: UIViewController {
    let pageID: UUID
    private let store = Store.shared
    private let textView = UITextView()

    init(pageID: UUID) {
        self.pageID = pageID
        super.init(nibName: nil, bundle: nil)
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) is not used")
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .systemBackground
        textView.isEditable = false
        textView.isSelectable = false
        textView.isScrollEnabled = false
        textView.backgroundColor = .clear
        textView.textContainerInset = UIEdgeInsets(top: 16, left: 12, bottom: 16, right: 12)
        textView.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(textView)
        NSLayoutConstraint.activate([
            textView.topAnchor.constraint(equalTo: view.topAnchor),
            textView.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            textView.trailingAnchor.constraint(equalTo: view.trailingAnchor),
        ])
        guard let page = store.page(pageID) else { return }
        let text = NSMutableAttributedString(string: page.title + "\n", attributes: [
            .font: UIFont.systemFont(ofSize: UIFont.preferredFont(forTextStyle: .title3).pointSize, weight: .semibold),
            .foregroundColor: UIColor.label,
        ])
        text.append(MarkdownRenderer.render(page.bodyMarkdown, traitCollection: traitCollection) { [store] in store.issue(withKey: $0) != nil })
        textView.attributedText = text
        let screenWidth = view.window?.windowScene?.screen.bounds.width ?? UIScreen.main.bounds.width
        let width = UIDevice.current.userInterfaceIdiom == .phone ? screenWidth - 32 : 340
        let height = textView.sizeThatFits(CGSize(width: width, height: .greatestFiniteMagnitude)).height
        preferredContentSize = CGSize(width: width, height: min(height, 440))
    }
}
