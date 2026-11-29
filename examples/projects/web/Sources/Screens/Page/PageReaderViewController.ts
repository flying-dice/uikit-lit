import {
  NSAttributedString, NSLayoutConstraint, NSMutableAttributedString, NSMutableParagraphStyle, NSTextAttachment, UIAction, UIButton, UIColor,
  UIContentUnavailableConfiguration, UIFont, UIImage, UIImageSymbolConfiguration, UITextView, UIViewController, define,
  type NSAttributes, type UIContentUnavailableConfigurationState, type UIMenu, type UITextItem, type UITextItemMenuConfiguration,
  type UITextViewDelegate,
} from 'uikit-lit';
import type { UUID } from '../../Model/StoreDocument.js';
import { Store } from '../../Store/Store.js';
import { DateText } from '../../Shared/DateText.js';
import { LinkRouter } from '../../Shared/LinkRouter.js';
import { MarkdownRenderer } from '../../Shared/MarkdownRenderer.js';

/**
 * Read mode (§4.14.2): one scrolling `UITextView`, read-only and selectable, laid out within
 * the readable content guide. The text is the breadcrumb, "Updated 3 days ago", the rendered
 * body and the child pages. Internal links push onto this stack.
 */
export class PageReaderViewController extends UIViewController implements UITextViewDelegate {
  private readonly store = Store.shared;
  readonly textView = new UITextView();
  /** Starts editing (the empty state's **Edit** button). */
  startEditing: (() => void) | null = null;

  constructor(readonly pageID: UUID) {
    super();
  }

  override viewDidLoad() {
    super.viewDidLoad();
    this.view.backgroundColor = UIColor.systemBackground;
    this.textView.isEditable = false;
    this.textView.isSelectable = true;
    this.textView.backgroundColor = UIColor.clear;
    this.textView.delegate = this;
    this.textView.textContainerInset = { top: 16, left: 0, bottom: 32, right: 0 };
    this.textView.textContainer.lineFragmentPadding = 0;
    this.textView.alwaysBounceVertical = true;
    this.textView.translatesAutoresizingMaskIntoConstraints = false;
    this.view.addSubview(this.textView);
    const readable = this.view.readableContentGuide;
    NSLayoutConstraint.activate([
      this.textView.topAnchor.constraint({ equalTo: this.view.topAnchor }),
      this.textView.bottomAnchor.constraint({ equalTo: this.view.bottomAnchor }),
      this.textView.leadingAnchor.constraint({ equalTo: readable.leadingAnchor }),
      this.textView.trailingAnchor.constraint({ equalTo: readable.trailingAnchor }),
    ]);
    this.renderPage();
    this.registerForTraitChanges(['preferredContentSizeCategory'], (self) => {
      self.renderPage();
    });
  }

  /**
   * Breadcrumb · meta · body · child pages (§4.14.2).
   * `renderPage`: the Swift `render()`. A view controller is a Lit element, whose `render()`
   * draws its template, so the name can't be reused.
   */
  renderPage() {
    const page = this.store.page(this.pageID);
    if (!page) return;
    const footnote = UIFont.preferredFont('footnote', this.traitCollection);
    const secondary: NSAttributes = { font: footnote, foregroundColor: UIColor.secondaryLabel };
    const text = new NSMutableAttributedString();

    // "Mobile App › Product Brief › ": each page ancestor links to its page; the project is plain text.
    text.append(new NSAttributedString((this.store.project(page.projectId)?.name ?? '') + ' › ', secondary));
    for (const ancestor of this.store.ancestorPages(this.pageID)) {
      const link: NSAttributes = { ...secondary };
      link.link = MarkdownRenderer.pageURL(ancestor.id) ?? undefined;
      text.append(new NSAttributedString(ancestor.title, link));
      text.append(new NSAttributedString(' › ', secondary));
    }
    text.append(new NSAttributedString('\n' + DateText.updated(page.updatedAt) + '\n', secondary));

    if (page.bodyMarkdown.length > 0) {
      text.append(new NSAttributedString('\n', secondary));
      const store = this.store;
      text.append(MarkdownRenderer.render(page.bodyMarkdown, { traitCollection: this.traitCollection, linksIssueKey: (key) => store.issueWithKey(key) !== null }));
    }

    const children = this.store.childPages(this.pageID, { inProject: page.projectId });
    if (children.length > 0) {
      const body = UIFont.preferredFont('body', this.traitCollection);
      const heading = new NSMutableParagraphStyle();
      heading.paragraphSpacingBefore = 20;
      heading.paragraphSpacing = 6;
      text.append(new NSAttributedString('\nChild Pages\n', {
        font: UIFont.preferredFont('headline', this.traitCollection),
        foregroundColor: UIColor.label, paragraphStyle: heading,
        accessibilityTextHeadingLevel: 2,
      }));
      for (const [index, child] of children.entries()) {
        const attachment = new NSTextAttachment();
        attachment.image = UIImage.systemImage('doc.text', UIImageSymbolConfiguration.withFont(body))
          .withTintColor(this.store.project(page.projectId)?.color.uiColor ?? UIColor.tintColor, 'alwaysOriginal');
        text.append(new NSAttributedString({ attachment }));
        text.append(new NSAttributedString(' ', { font: body }));
        text.append(new NSAttributedString(child.title, {
          font: body, link: MarkdownRenderer.pageURL(child.id) ?? undefined,
        }));
        if (index < children.length - 1) text.append(new NSAttributedString('\n', { font: body }));
      }
    }
    this.textView.attributedText = text;
    this.setNeedsUpdateContentUnavailableConfiguration();
  }

  /** Empty body and no children: "Empty Page" with an **Edit** button. */
  override updateContentUnavailableConfiguration(_state: UIContentUnavailableConfigurationState) {
    const page = this.store.page(this.pageID);
    if (!page || page.bodyMarkdown.length > 0 || this.store.childPages(this.pageID, { inProject: page.projectId }).length > 0) {
      this.contentUnavailableConfiguration = null;
      return;
    }
    const configuration = UIContentUnavailableConfiguration.empty();
    configuration.image = 'doc.text';
    configuration.text = 'Empty Page';
    configuration.secondaryText = 'Add notes, specs or decisions.';
    const button = UIButton.Configuration.filled();
    button.title = 'Edit';
    configuration.button = button;
    configuration.buttonProperties.primaryAction = new UIAction({ handler: () => { this.startEditing?.(); } });
    this.contentUnavailableConfiguration = configuration;
  }

  // MARK: - UITextViewDelegate (links)

  primaryActionFor(_textView: UITextView, textItem: UITextItem, defaultAction: UIAction): UIAction | null {
    return LinkRouter.primaryAction(textItem, { defaultAction, store: this.store, navigationController: this.navigationController });
  }

  menuConfigurationFor(_textView: UITextView, textItem: UITextItem, defaultMenu: UIMenu): UITextItemMenuConfiguration | null {
    return LinkRouter.menuConfiguration(textItem, { defaultMenu, store: this.store, navigationController: this.navigationController });
  }
}
define('projects-page-reader-view-controller', PageReaderViewController);
