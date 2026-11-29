import UIKit

/// The edit menu's **Insert Issue Link ▸** (§4.11, §6 row 41), shared by the Issue Editor's
/// description and the Page editor. It lists recently viewed issues, then recently updated
/// ones, and inserts the key (`MOB-4`), which the markdown renderer links.
@MainActor
enum InsertIssueLinkMenu {
    static func menu(for textView: UITextView, range: NSRange, store: Store) -> UIMenu {
        let recent = store.recentItems().filter { $0.kind == .issue }.compactMap { store.issue($0.id) }
        let updated = store.activeProjects.flatMap { store.issues(inProject: $0.id) }.sorted { $0.updatedAt > $1.updatedAt }
        var seen = Set<UUID>()
        let issues = (recent + updated).filter { seen.insert($0.id).inserted }.prefix(8)
        let actions = issues.map { issue in
            let key = store.key(for: issue)
            return UIAction(title: key, subtitle: issue.title) { [weak textView] _ in
                guard let textView else { return }
                insert(key, in: textView, range: range)
            }
        }
        return UIMenu(title: "Insert Issue Link", image: UIImage(systemName: "number"), children: actions)
    }

    /// Replaces the range through `UITextInput`, so the text view's undo stack records it.
    private static func insert(_ text: String, in textView: UITextView, range: NSRange) {
        guard let start = textView.position(from: textView.beginningOfDocument, offset: range.location),
              let end = textView.position(from: start, offset: range.length),
              let textRange = textView.textRange(from: start, to: end) else { return }
        textView.replace(textRange, withText: text)
        textView.delegate?.textViewDidChange?(textView)
    }
}
