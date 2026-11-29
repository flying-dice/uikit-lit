import UIKit

/// Read mode (§4.14.2): one scrolling `UITextView`, read-only and selectable, laid out within
/// the readable content guide. The text is the breadcrumb, "Updated 3 days ago", the rendered
/// body and the child pages. Internal links push onto this stack.
final class PageReaderViewController: UIViewController, UITextViewDelegate {
    let pageID: UUID
    private let store = Store.shared
    let textView = UITextView()
    /// Starts editing (the empty state's **Edit** button).
    var startEditing: (() -> Void)?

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
        textView.isSelectable = true
        textView.backgroundColor = .clear
        textView.delegate = self
        textView.textContainerInset = UIEdgeInsets(top: 16, left: 0, bottom: 32, right: 0)
        textView.textContainer.lineFragmentPadding = 0
        textView.alwaysBounceVertical = true
        textView.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(textView)
        let readable = view.readableContentGuide
        NSLayoutConstraint.activate([
            textView.topAnchor.constraint(equalTo: view.topAnchor),
            textView.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            textView.leadingAnchor.constraint(equalTo: readable.leadingAnchor),
            textView.trailingAnchor.constraint(equalTo: readable.trailingAnchor),
        ])
        render()
        registerForTraitChanges([UITraitPreferredContentSizeCategory.self]) { (self: Self, _: UITraitCollection) in
            self.render()
        }
    }

    /// Breadcrumb · meta · body · child pages (§4.14.2).
    func render() {
        guard let page = store.page(pageID) else { return }
        let footnote = UIFont.preferredFont(forTextStyle: .footnote, compatibleWith: traitCollection)
        let secondary: [NSAttributedString.Key: Any] = [.font: footnote, .foregroundColor: UIColor.secondaryLabel]
        let text = NSMutableAttributedString()

        // "Mobile App › Product Brief › ": each page ancestor links to its page; the project is plain text.
        text.append(NSAttributedString(string: (store.project(page.projectId)?.name ?? "") + " › ", attributes: secondary))
        for ancestor in store.ancestorPages(of: pageID) {
            var link = secondary
            link[.link] = MarkdownRenderer.pageURL(ancestor.id)
            text.append(NSAttributedString(string: ancestor.title, attributes: link))
            text.append(NSAttributedString(string: " › ", attributes: secondary))
        }
        text.append(NSAttributedString(string: "\n" + DateText.updated(page.updatedAt) + "\n", attributes: secondary))

        if !page.bodyMarkdown.isEmpty {
            text.append(NSAttributedString(string: "\n", attributes: secondary))
            text.append(MarkdownRenderer.render(page.bodyMarkdown, traitCollection: traitCollection) { [store] in store.issue(withKey: $0) != nil })
        }

        let children = store.childPages(of: pageID, inProject: page.projectId)
        if !children.isEmpty {
            let body = UIFont.preferredFont(forTextStyle: .body, compatibleWith: traitCollection)
            let heading = NSMutableParagraphStyle()
            heading.paragraphSpacingBefore = 20
            heading.paragraphSpacing = 6
            text.append(NSAttributedString(string: "\nChild Pages\n", attributes: [
                .font: UIFont.preferredFont(forTextStyle: .headline, compatibleWith: traitCollection),
                .foregroundColor: UIColor.label, .paragraphStyle: heading,
                .accessibilityTextHeadingLevel: 2,
            ]))
            for (index, child) in children.enumerated() {
                let attachment = NSTextAttachment()
                attachment.image = UIImage(systemName: "doc.text", withConfiguration: UIImage.SymbolConfiguration(font: body))?
                    .withTintColor(store.project(page.projectId)?.color.uiColor ?? .tintColor, renderingMode: .alwaysOriginal)
                text.append(NSAttributedString(attachment: attachment))
                text.append(NSAttributedString(string: " ", attributes: [.font: body]))
                text.append(NSAttributedString(string: child.title, attributes: [
                    .font: body, .link: MarkdownRenderer.pageURL(child.id) as Any,
                ]))
                if index < children.count - 1 { text.append(NSAttributedString(string: "\n", attributes: [.font: body])) }
            }
        }
        textView.attributedText = text
        setNeedsUpdateContentUnavailableConfiguration()
    }

    /// Empty body and no children: "Empty Page" with an **Edit** button.
    override func updateContentUnavailableConfiguration(using state: UIContentUnavailableConfigurationState) {
        guard let page = store.page(pageID), page.bodyMarkdown.isEmpty,
              store.childPages(of: pageID, inProject: page.projectId).isEmpty else {
            contentUnavailableConfiguration = nil
            return
        }
        var configuration = UIContentUnavailableConfiguration.empty()
        configuration.image = UIImage(systemName: "doc.text")
        configuration.text = "Empty Page"
        configuration.secondaryText = "Add notes, specs or decisions."
        var button = UIButton.Configuration.filled()
        button.title = "Edit"
        configuration.button = button
        configuration.buttonProperties.primaryAction = UIAction { [weak self] _ in self?.startEditing?() }
        contentUnavailableConfiguration = configuration
    }

    // MARK: - UITextViewDelegate (links)

    func textView(_ textView: UITextView, primaryActionFor textItem: UITextItem, defaultAction: UIAction) -> UIAction? {
        LinkRouter.primaryAction(for: textItem, defaultAction: defaultAction, store: store, navigationController: navigationController)
    }

    func textView(_ textView: UITextView, menuConfigurationFor textItem: UITextItem, defaultMenu: UIMenu) -> UITextItem.MenuConfiguration? {
        LinkRouter.menuConfiguration(for: textItem, defaultMenu: defaultMenu, store: store, navigationController: navigationController)
    }
}
