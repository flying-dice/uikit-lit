import {
  NSLayoutConstraint, UIColor, UIDevice, UIFont, UIFontMetrics, UILabel, UILayoutPriority, UIScreen, UIStackView, UIView, UIViewController, define,
  type UIFontTextStyle,
} from 'uikit-lit';
import { IssuePriority } from '../../Model/IssuePriority.js';
import type { UUID } from '../../Model/StoreDocument.js';
import { Store } from '../../Store/Store.js';
import { MarkdownRenderer } from '../../Shared/MarkdownRenderer.js';

/**
 * The context-menu preview for an issue (§4.1.3): key and type in `.footnote`, title in
 * `.title3` semibold, a status, priority and assignee line, and the first six lines of the
 * description. 340 pt wide (iPhone: screen width minus 32), up to 440 pt tall.
 */
export class IssuePreviewViewController extends UIViewController {
  private readonly store = Store.shared;

  constructor(readonly issueID: UUID) {
    super();
  }

  override viewDidLoad() {
    super.viewDidLoad();
    this.view.backgroundColor = UIColor.systemBackground;
    const issue = this.store.issue(this.issueID);
    if (!issue) return;

    const keyLabel = this.makeLabel('footnote', UIColor.secondaryLabel);
    keyLabel.text = `${this.store.key(issue)} · ${issue.type.title}`;

    const titleLabel = this.makeLabel('title3', UIColor.label);
    titleLabel.font = new UIFontMetrics('title3').scaledFont(UIFont.systemFont(20, 'semibold'));
    titleLabel.text = issue.title;
    titleLabel.numberOfLines = 0;

    const metaLabel = this.makeLabel('subheadline', UIColor.secondaryLabel);
    const meta = [issue.status.title];
    if (issue.priority !== IssuePriority.none) meta.push(`${issue.priority.title} priority`);
    meta.push((issue.assigneeId ? this.store.person(issue.assigneeId)?.name : null) ?? 'Unassigned');
    metaLabel.text = meta.join(' · ');
    metaLabel.numberOfLines = 0;

    const stack = new UIStackView([keyLabel, titleLabel, metaLabel]);
    if (issue.descriptionMarkdown.length > 0) {
      const descriptionLabel = this.makeLabel('body', UIColor.label);
      const store = this.store;
      descriptionLabel.attributedText = MarkdownRenderer.render(issue.descriptionMarkdown, {
        traitCollection: this.traitCollection, linksIssueKey: (key) => store.issueWithKey(key) !== null,
      });
      descriptionLabel.numberOfLines = 6;
      stack.addArrangedSubview(descriptionLabel);
      stack.setCustomSpacing(12, { after: metaLabel });
    }
    stack.axis = 'vertical';
    stack.spacing = 6;
    stack.translatesAutoresizingMaskIntoConstraints = false;
    this.view.addSubview(stack);
    NSLayoutConstraint.activate([
      stack.leadingAnchor.constraint({ equalTo: this.view.leadingAnchor, constant: 16 }),
      stack.trailingAnchor.constraint({ equalTo: this.view.trailingAnchor, constant: -16 }),
      stack.topAnchor.constraint({ equalTo: this.view.topAnchor, constant: 16 }),
    ]);

    // The size class isn't settled while a preview loads, so go by device. (The window is the screen here.)
    const screenWidth = this.view.window?.bounds.size.width ?? UIScreen.main.bounds.size.width;
    const width = UIDevice.current.userInterfaceIdiom === 'phone' ? screenWidth - 32 : 340;
    const fitting = stack.systemLayoutSizeFitting({ width: width - 32, height: UIView.layoutFittingCompressedSize.height },
      { withHorizontalFittingPriority: UILayoutPriority.required, verticalFittingPriority: UILayoutPriority.fittingSizeLevel });
    this.preferredContentSize = { width, height: Math.min(fitting.height + 32, 440) };
  }

  private makeLabel(textStyle: UIFontTextStyle, color: UIColor): UILabel {
    const label = new UILabel();
    label.font = UIFont.preferredFont(textStyle);
    label.adjustsFontForContentSizeCategory = true;
    label.textColor = color;
    return label;
  }
}
define('projects-issue-preview-view-controller', IssuePreviewViewController);
