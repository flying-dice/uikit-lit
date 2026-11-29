import UIKit

/// The text-input alert (§4.1.5): `UIAlertController(.alert)` with one text field. The primary
/// action is disabled while the input is invalid (empty), and Return triggers it (`preferredAction`).
@MainActor
enum TextInputAlert {
    static func make(title: String, message: String? = nil, placeholder: String, text: String? = nil,
                     actionTitle: String, autocapitalization: UITextAutocapitalizationType = .words,
                     isValid: @escaping (String) -> Bool = { !$0.isEmpty },
                     handler: @escaping (String) -> Void) -> UIAlertController {
        let alert = UIAlertController(title: title, message: message, preferredStyle: .alert)
        let action = UIAlertAction(title: actionTitle, style: .default) { [weak alert] _ in
            handler(Self.trimmed(alert?.textFields?.first?.text))
        }
        alert.addTextField { [weak action] textField in
            textField.placeholder = placeholder
            textField.text = text
            textField.autocapitalizationType = autocapitalization
            textField.clearButtonMode = .whileEditing
            textField.addAction(UIAction { [weak action, weak textField] _ in
                action?.isEnabled = isValid(Self.trimmed(textField?.text))
            }, for: .editingChanged)
        }
        alert.addAction(UIAlertAction(title: "Cancel", style: .cancel))
        alert.addAction(action)
        alert.preferredAction = action
        action.isEnabled = isValid(trimmed(text))
        return alert
    }

    private static func trimmed(_ text: String?) -> String {
        (text ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
    }
}
