import { NSLayoutConstraint, NSMutableAttributedString, UIColor, UIDevice, UIFont, UITextView, UIViewController, define } from 'uikit-lit';
import type { UUID } from '../../Model/StoreDocument.js';
import { Store } from '../../Store/Store.js';
import { MarkdownRenderer } from '../../Shared/MarkdownRenderer.js';

/**
 * The context-menu preview for a page (§4.13): the page rendered read-only, 340 × 440 pt
 * (iPhone: screen width minus 32).
 */
export class PagePreviewViewController extends UIViewController {
  private readonly store = Store.shared;
  private readonly textView = new UITextView();

  constructor(readonly pageID: UUID) {
    super();
  }

  override viewDidLoad() {
    super.viewDidLoad();
    this.view.backgroundColor = UIColor.systemBackground;
    this.textView.isEditable = false;
    this.textView.isSelectable = false;
    this.textView.isScrollEnabled = false;
    this.textView.backgroundColor = UIColor.clear;
    this.textView.textContainerInset = { top: 16, left: 12, bottom: 16, right: 12 };
    this.textView.translatesAutoresizingMaskIntoConstraints = false;
    this.view.addSubview(this.textView);
    NSLayoutConstraint.activate([
      this.textView.topAnchor.constraint({ equalTo: this.view.topAnchor }),
      this.textView.leadingAnchor.constraint({ equalTo: this.view.leadingAnchor }),
      this.textView.trailingAnchor.constraint({ equalTo: this.view.trailingAnchor }),
    ]);
    const page = this.store.page(this.pageID);
    if (!page) return;
    const text = new NSMutableAttributedString(page.title + '\n', {
      font: UIFont.systemFont(UIFont.preferredFont('title3').pointSize, 'semibold'),
      foregroundColor: UIColor.label,
    });
    const store = this.store;
    text.append(MarkdownRenderer.render(page.bodyMarkdown, { traitCollection: this.traitCollection, linksIssueKey: (key) => store.issueWithKey(key) !== null }));
    this.textView.attributedText = text;
    // (The window is the screen here, as in IssuePreviewViewController.)
    const screenWidth = this.view.window?.bounds.size.width ?? 0;
    const width = UIDevice.current.userInterfaceIdiom === 'phone' ? screenWidth - 32 : 340;
    const height = this.textView.sizeThatFits({ width, height: Number.MAX_VALUE }).height;
    this.preferredContentSize = { width, height: Math.min(height, 440) };
  }
}
define('projects-page-preview-view-controller', PagePreviewViewController);
