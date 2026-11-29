import UIKit

/// Edit mode (§4.14.3): one scrolling, editable `UITextView` of raw markdown in `.body`, its
/// bottom pinned to the keyboard. §0 defers the formatting bar and find and replace.
final class PageEditorViewController: UIViewController, UITextViewDelegate {
    let textView = UITextView()
    private let initialText: String

    init(text: String) {
        self.initialText = text
        super.init(nibName: nil, bundle: nil)
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) is not used")
    }

    var text: String { textView.text }
    var isDirty: Bool { textView.text != initialText }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .systemBackground
        textView.text = initialText
        textView.font = .preferredFont(forTextStyle: .body)
        textView.adjustsFontForContentSizeCategory = true
        textView.keyboardDismissMode = .interactive
        textView.autocapitalizationType = .sentences
        textView.backgroundColor = .clear
        textView.textContainerInset = UIEdgeInsets(top: 16, left: 0, bottom: 16, right: 0)
        textView.textContainer.lineFragmentPadding = 0
        textView.accessibilityLabel = "Page Text"
        textView.delegate = self
        textView.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(textView)
        let readable = view.readableContentGuide
        NSLayoutConstraint.activate([
            textView.topAnchor.constraint(equalTo: view.topAnchor),
            textView.bottomAnchor.constraint(equalTo: view.keyboardLayoutGuide.topAnchor),
            textView.leadingAnchor.constraint(equalTo: readable.leadingAnchor),
            textView.trailingAnchor.constraint(equalTo: readable.trailingAnchor),
        ])
    }

    /// The edit menu gains Insert Issue Link ▸ (§4.14.3).
    func textView(_ textView: UITextView, editMenuForTextIn range: NSRange, suggestedActions: [UIMenuElement]) -> UIMenu? {
        UIMenu(children: suggestedActions + [InsertIssueLinkMenu.menu(for: textView, range: range, store: Store.shared)])
    }

    /// The cursor goes to the end of the text and the keyboard shows.
    func beginEditing() {
        textView.becomeFirstResponder()
        let end = textView.endOfDocument
        textView.selectedTextRange = textView.textRange(from: end, to: end)
    }
}
