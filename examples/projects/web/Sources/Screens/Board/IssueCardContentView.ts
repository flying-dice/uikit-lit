import {
  NSLayoutConstraint, UIColor, UIFont, UIFontMetrics, UIImage, UIImageSymbolConfiguration, UIImageView, UILabel, UILayoutPriority, UIStackView,
  UIView, define,
  type UIContentConfiguration, type UIContentView,
} from 'uikit-lit';
import { InitialsAvatar } from '../../Shared/InitialsAvatar.js';
import { IssueCardContentConfiguration } from './IssueCardContentConfiguration.js';

/**
 * The content view for `IssueCardContentConfiguration` (§4.9): three rows in a vertical
 * `UIStackView`, all `UILabel` and `UIImageView`.
 */
export class IssueCardContentView extends UIView implements UIContentView {
  private readonly typeImageView = new UIImageView();
  private readonly keyLabel = new UILabel();
  private readonly priorityImageView = new UIImageView();
  private readonly titleLabel = new UILabel();
  private readonly labelsLabel = new UILabel();
  private readonly dueImageView = new UIImageView();
  private readonly dueLabel = new UILabel();
  private readonly avatarImageView = new UIImageView();
  private avatarWidth!: NSLayoutConstraint;
  private avatarHeight!: NSLayoutConstraint;
  private readonly footerStack = new UIStackView();
  private readonly footerSpacer = new UIView();
  private readonly dueStack = new UIStackView();
  private currentConfiguration: IssueCardContentConfiguration;

  get configuration(): UIContentConfiguration { return this.currentConfiguration; }
  set configuration(newValue: UIContentConfiguration) {
    if (!(newValue instanceof IssueCardContentConfiguration)) return;
    this.apply(newValue);
  }

  constructor(configuration: IssueCardContentConfiguration) {
    super();
    this.currentConfiguration = configuration;
    const caption = UIFont.preferredFont('caption1');
    this.keyLabel.font = new UIFontMetrics('caption1').scaledFont(UIFont.monospacedDigitSystemFont(12, 'regular'));
    this.keyLabel.adjustsFontForContentSizeCategory = true;
    this.keyLabel.textColor = UIColor.secondaryLabel;
    this.titleLabel.font = new UIFontMetrics('subheadline').scaledFont(UIFont.systemFont(15, 'semibold'));
    this.titleLabel.adjustsFontForContentSizeCategory = true;
    for (const label of [this.labelsLabel, this.dueLabel]) {
      label.font = caption;
      label.adjustsFontForContentSizeCategory = true;
      label.textColor = UIColor.secondaryLabel;
    }
    this.labelsLabel.lineBreakMode = 'byTruncatingTail';
    this.labelsLabel.setContentCompressionResistancePriority(UILayoutPriority.defaultLow, 'horizontal');
    const symbolConfiguration = UIImageSymbolConfiguration.withTextStyle('caption1');
    for (const imageView of [this.typeImageView, this.priorityImageView, this.dueImageView]) {
      imageView.preferredSymbolConfiguration = symbolConfiguration;
      imageView.setContentHuggingPriority(UILayoutPriority.required, 'horizontal');
    }
    this.dueImageView.image = UIImage.systemImage('calendar');
    // A square frame sized to the avatar (§4.1.2: scaled by `.footnote` metrics), so the stacked
    // footer at accessibility sizes can't stretch or clip it.
    this.avatarImageView.contentMode = 'center';
    this.avatarImageView.translatesAutoresizingMaskIntoConstraints = false;
    this.avatarWidth = this.avatarImageView.widthAnchor.constraint({ equalToConstant: 20 });
    this.avatarHeight = this.avatarImageView.heightAnchor.constraint({ equalToConstant: 20 });
    NSLayoutConstraint.activate([this.avatarWidth, this.avatarHeight]);

    const headerStack = new UIStackView([this.typeImageView, this.keyLabel, new UIView(), this.priorityImageView]);
    headerStack.spacing = 6;
    headerStack.alignment = 'center';
    this.dueStack.addArrangedSubview(this.dueImageView);
    this.dueStack.addArrangedSubview(this.dueLabel);
    this.dueStack.spacing = 3;
    this.dueStack.alignment = 'center';
    // Labels · due date · (spacer) · avatar, so the avatar stays trailing.
    for (const view of [this.labelsLabel, this.dueStack, this.footerSpacer, this.avatarImageView]) this.footerStack.addArrangedSubview(view);
    this.footerStack.spacing = 8;
    const stack = new UIStackView([headerStack, this.titleLabel, this.footerStack]);
    stack.axis = 'vertical';
    stack.spacing = 6;
    stack.translatesAutoresizingMaskIntoConstraints = false;
    this.addSubview(stack);
    NSLayoutConstraint.activate([
      stack.leadingAnchor.constraint({ equalTo: this.leadingAnchor, constant: 12 }),
      stack.trailingAnchor.constraint({ equalTo: this.trailingAnchor, constant: -12 }),
      stack.topAnchor.constraint({ equalTo: this.topAnchor, constant: 10 }),
      stack.bottomAnchor.constraint({ equalTo: this.bottomAnchor, constant: -10 }),
    ]);
    this.apply(configuration);
  }

  private apply(configuration: IssueCardContentConfiguration) {
    this.currentConfiguration = configuration;
    this.typeImageView.image = UIImage.systemImage(configuration.typeSymbolName);
    this.typeImageView.tintColor = configuration.typeColor;
    this.keyLabel.text = configuration.key;
    this.priorityImageView.image = configuration.prioritySymbolName !== null ? UIImage.systemImage(configuration.prioritySymbolName) : null;
    this.priorityImageView.tintColor = configuration.priorityColor;
    this.priorityImageView.isHidden = configuration.prioritySymbolName === null;
    this.titleLabel.text = configuration.title;
    this.titleLabel.textColor = configuration.isDone ? UIColor.secondaryLabel : UIColor.label;
    this.titleLabel.numberOfLines = configuration.isAccessibilitySize ? 6 : 3;
    this.labelsLabel.text = configuration.labelsText;
    this.labelsLabel.isHidden = configuration.labelsText === null;
    this.dueLabel.text = configuration.dueText;
    this.dueLabel.textColor = configuration.dueColor;
    this.dueImageView.image = UIImage.systemImage(configuration.isOverdue ? 'calendar.badge.exclamationmark' : 'calendar');
    this.dueImageView.tintColor = configuration.dueColor;
    this.dueStack.isHidden = configuration.dueText === null;
    if (configuration.initials !== null) {
      const size = InitialsAvatar.scaledSize(this.traitCollection);
      this.avatarImageView.image = InitialsAvatar.image(configuration.initials, size);
      this.avatarWidth.constant = size;
      this.avatarHeight.constant = size;
      this.avatarImageView.isHidden = false;
    } else {
      this.avatarImageView.isHidden = true;
    }
    this.footerStack.isHidden = configuration.labelsText === null && configuration.dueText === null && configuration.initials === null;
    this.footerStack.axis = configuration.isAccessibilitySize ? 'vertical' : 'horizontal';
    this.footerStack.alignment = configuration.isAccessibilitySize ? 'leading' : 'center';
    this.footerSpacer.isHidden = configuration.isAccessibilitySize;
  }
}
define('projects-issue-card-content-view', IssueCardContentView);
