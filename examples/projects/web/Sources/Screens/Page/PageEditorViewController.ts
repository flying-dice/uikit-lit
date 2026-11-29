import { NSLayoutConstraint, UIColor, UIFont, UITextView, UIViewController, define } from 'uikit-lit';

/**
 * Edit mode (§4.14.3): one scrolling, editable `UITextView` of raw markdown in `.body`, its
 * bottom pinned to the keyboard. §0 defers the formatting bar and find and replace.
 */
export class PageEditorViewController extends UIViewController {
  readonly textView = new UITextView();
  private readonly initialText: string;

  constructor(text: string) {
    super();
    this.initialText = text;
  }

  get text(): string { return this.textView.text; }
  get isDirty(): boolean { return this.textView.text !== this.initialText; }

  override viewDidLoad() {
    super.viewDidLoad();
    this.view.backgroundColor = UIColor.systemBackground;
    this.textView.text = this.initialText;
    this.textView.font = UIFont.preferredFont('body');
    this.textView.adjustsFontForContentSizeCategory = true;
    this.textView.autocapitalizationType = 'sentences';
    this.textView.backgroundColor = UIColor.clear;
    this.textView.textContainerInset = { top: 16, left: 0, bottom: 16, right: 0 };
    this.textView.textContainer.lineFragmentPadding = 0;
    this.textView.accessibilityLabel = 'Page Text';
    this.textView.translatesAutoresizingMaskIntoConstraints = false;
    this.view.addSubview(this.textView);
    const readable = this.view.readableContentGuide;
    NSLayoutConstraint.activate([
      this.textView.topAnchor.constraint({ equalTo: this.view.topAnchor }),
      this.textView.bottomAnchor.constraint({ equalTo: this.view.keyboardLayoutGuide.topAnchor }),
      this.textView.leadingAnchor.constraint({ equalTo: readable.leadingAnchor }),
      this.textView.trailingAnchor.constraint({ equalTo: readable.trailingAnchor }),
    ]);
  }

  /** The cursor goes to the end of the text and the keyboard shows. */
  beginEditing() {
    this.textView.becomeFirstResponder();
    const end = this.textView.endOfDocument;
    this.textView.selectedTextRange = this.textView.textRange(end, { to: end });
  }
}
define('projects-page-editor-view-controller', PageEditorViewController);
