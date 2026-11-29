import UIKit

/// The content view for `IssueCardContentConfiguration` (§4.9): three rows in a vertical
/// `UIStackView`, all `UILabel` and `UIImageView`.
final class IssueCardContentView: UIView, UIContentView {
    private let typeImageView = UIImageView()
    private let keyLabel = UILabel()
    private let priorityImageView = UIImageView()
    private let titleLabel = UILabel()
    private let labelsLabel = UILabel()
    private let dueImageView = UIImageView()
    private let dueLabel = UILabel()
    private let avatarImageView = UIImageView()
    private var avatarWidth: NSLayoutConstraint!
    private var avatarHeight: NSLayoutConstraint!
    private let footerStack = UIStackView()
    private let footerSpacer = UIView()
    private let dueStack = UIStackView()
    private var currentConfiguration: IssueCardContentConfiguration

    var configuration: UIContentConfiguration {
        get { currentConfiguration }
        set {
            guard let configuration = newValue as? IssueCardContentConfiguration else { return }
            apply(configuration)
        }
    }

    init(configuration: IssueCardContentConfiguration) {
        currentConfiguration = configuration
        super.init(frame: .zero)
        let caption = UIFont.preferredFont(forTextStyle: .caption1)
        keyLabel.font = UIFontMetrics(forTextStyle: .caption1).scaledFont(for: .monospacedDigitSystemFont(ofSize: 12, weight: .regular))
        keyLabel.adjustsFontForContentSizeCategory = true
        keyLabel.textColor = .secondaryLabel
        titleLabel.font = UIFontMetrics(forTextStyle: .subheadline).scaledFont(for: .systemFont(ofSize: 15, weight: .semibold))
        titleLabel.adjustsFontForContentSizeCategory = true
        for label in [labelsLabel, dueLabel] {
            label.font = caption
            label.adjustsFontForContentSizeCategory = true
            label.textColor = .secondaryLabel
        }
        labelsLabel.lineBreakMode = .byTruncatingTail
        labelsLabel.setContentCompressionResistancePriority(.defaultLow, for: .horizontal)
        let symbolConfiguration = UIImage.SymbolConfiguration(textStyle: .caption1)
        for imageView in [typeImageView, priorityImageView, dueImageView] {
            imageView.preferredSymbolConfiguration = symbolConfiguration
            imageView.setContentHuggingPriority(.required, for: .horizontal)
        }
        dueImageView.image = UIImage(systemName: "calendar")
        // A square frame sized to the avatar (§4.1.2: scaled by `.footnote` metrics), so the stacked
        // footer at accessibility sizes can't stretch or clip it.
        avatarImageView.contentMode = .center
        avatarImageView.translatesAutoresizingMaskIntoConstraints = false
        avatarWidth = avatarImageView.widthAnchor.constraint(equalToConstant: 20)
        avatarHeight = avatarImageView.heightAnchor.constraint(equalToConstant: 20)
        NSLayoutConstraint.activate([avatarWidth, avatarHeight])

        let headerStack = UIStackView(arrangedSubviews: [typeImageView, keyLabel, UIView(), priorityImageView])
        headerStack.spacing = 6
        headerStack.alignment = .center
        dueStack.addArrangedSubview(dueImageView)
        dueStack.addArrangedSubview(dueLabel)
        dueStack.spacing = 3
        dueStack.alignment = .center
        // Labels · due date · (spacer) · avatar, so the avatar stays trailing.
        for view in [labelsLabel, dueStack, footerSpacer, avatarImageView] { footerStack.addArrangedSubview(view) }
        footerStack.spacing = 8
        let stack = UIStackView(arrangedSubviews: [headerStack, titleLabel, footerStack])
        stack.axis = .vertical
        stack.spacing = 6
        stack.translatesAutoresizingMaskIntoConstraints = false
        addSubview(stack)
        NSLayoutConstraint.activate([
            stack.leadingAnchor.constraint(equalTo: leadingAnchor, constant: 12),
            stack.trailingAnchor.constraint(equalTo: trailingAnchor, constant: -12),
            stack.topAnchor.constraint(equalTo: topAnchor, constant: 10),
            stack.bottomAnchor.constraint(equalTo: bottomAnchor, constant: -10),
        ])
        apply(configuration)
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) is not used")
    }

    private func apply(_ configuration: IssueCardContentConfiguration) {
        currentConfiguration = configuration
        typeImageView.image = UIImage(systemName: configuration.typeSymbolName)
        typeImageView.tintColor = configuration.typeColor
        keyLabel.text = configuration.key
        priorityImageView.image = configuration.prioritySymbolName.flatMap { UIImage(systemName: $0) }
        priorityImageView.tintColor = configuration.priorityColor
        priorityImageView.isHidden = configuration.prioritySymbolName == nil
        titleLabel.text = configuration.title
        titleLabel.textColor = configuration.isDone ? .secondaryLabel : .label
        titleLabel.numberOfLines = configuration.isAccessibilitySize ? 6 : 3
        labelsLabel.text = configuration.labelsText
        labelsLabel.isHidden = configuration.labelsText == nil
        dueLabel.text = configuration.dueText
        dueLabel.textColor = configuration.dueColor
        dueImageView.image = UIImage(systemName: configuration.isOverdue ? "calendar.badge.exclamationmark" : "calendar")
        dueImageView.tintColor = configuration.dueColor
        dueStack.isHidden = configuration.dueText == nil
        if let initials = configuration.initials {
            let size = InitialsAvatar.scaledSize(for: traitCollection)
            avatarImageView.image = InitialsAvatar.image(initials: initials, size: size)
            avatarWidth.constant = size
            avatarHeight.constant = size
            avatarImageView.isHidden = false
        } else {
            avatarImageView.isHidden = true
        }
        footerStack.isHidden = configuration.labelsText == nil && configuration.dueText == nil && configuration.initials == nil
        footerStack.axis = configuration.isAccessibilitySize ? .vertical : .horizontal
        footerStack.alignment = configuration.isAccessibilitySize ? .leading : .center
        footerSpacer.isHidden = configuration.isAccessibilitySize
    }
}
