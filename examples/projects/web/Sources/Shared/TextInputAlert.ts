import { UIAction, UIAlertAction, UIAlertController, type UITextAutocapitalizationType } from 'uikit-lit';

/**
 * The text-input alert (§4.1.5): `UIAlertController(.alert)` with one text field. The primary
 * action is disabled while the input is invalid (empty), and Return triggers it (`preferredAction`).
 */
export abstract class TextInputAlert {
  static make(options: {
    title: string;
    message?: string | null;
    placeholder: string;
    text?: string | null;
    actionTitle: string;
    autocapitalization?: UITextAutocapitalizationType;
    isValid?: (text: string) => boolean;
    handler: (text: string) => void;
  }): UIAlertController {
    const { title, message = null, placeholder, text = null, actionTitle, autocapitalization = 'words', isValid = (t: string) => t.length > 0, handler } = options;
    const alert = new UIAlertController({ title, message, preferredStyle: 'alert' });
    const action = new UIAlertAction({ title: actionTitle, style: 'default', handler: () => {
      handler(TextInputAlert.trimmed(alert.textFields[0]?.text));
    } });
    alert.addTextField((textField) => {
      textField.placeholder = placeholder;
      textField.text = text ?? '';
      textField.autocapitalizationType = autocapitalization;
      textField.clearButtonMode = 'whileEditing';
      textField.addAction(new UIAction({ handler: () => {
        action.isEnabled = isValid(TextInputAlert.trimmed(textField.text));
      } }), { for: 'editingChanged' });
    });
    alert.addAction(new UIAlertAction({ title: 'Cancel', style: 'cancel' }));
    alert.addAction(action);
    alert.preferredAction = action;
    action.isEnabled = isValid(TextInputAlert.trimmed(text));
    return alert;
  }

  private static trimmed(text: string | null | undefined): string {
    return (text ?? '').trim();
  }
}
