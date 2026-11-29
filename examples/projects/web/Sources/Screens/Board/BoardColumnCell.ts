import {
  NSCollectionLayoutDimension, NSCollectionLayoutGroup, NSCollectionLayoutItem, NSCollectionLayoutSection, NSCollectionLayoutSize,
  NSDiffableDataSourceSnapshot, NSLayoutConstraint, UIAction, UIButton, UICollectionView, UICollectionViewCell,
  UICollectionViewCompositionalLayout, UICollectionViewDiffableDataSource, UIColor, UIContentUnavailableConfiguration, UIContentUnavailableView,
  UIFont, UIImage, UIImageSymbolConfiguration, UIImageView, UILabel, UILayoutPriority, UIStackView, UIView, define,
} from 'uikit-lit';
import type { UUID } from '../../Model/StoreDocument.js';
import { IssueStatus } from '../../Model/IssueStatus.js';
import { IssueCardCell } from './IssueCardCell.js';

/**
 * One board column (§4.9): a header (status symbol · title · count · add button) above its own
 * vertical `UICollectionView` of cards, each column scrolling on its own. An empty column shows
 * a `UIContentUnavailableView` as the inner collection view's `backgroundView`.
 */
export class BoardColumnCell extends UICollectionViewCell {
  #status: IssueStatus = IssueStatus.todo;
  get status(): IssueStatus { return this.#status; }
  readonly columnView: UICollectionView;
  #dataSource!: UICollectionViewDiffableDataSource<number, UUID>;
  get dataSource(): UICollectionViewDiffableDataSource<number, UUID> { return this.#dataSource; }
  private readonly symbolView = new UIImageView();
  private readonly titleLabel = new UILabel();
  private readonly countLabel = new UILabel();
  private readonly addButton = new UIButton({ configuration: UIButton.Configuration.plain() });
  private readonly header = new UIStackView();
  /** Title and count: side by side, or the count wrapped under the title at accessibility sizes. */
  private readonly titleStack = new UIStackView();

  /** Configures each card: content, accessibility label, value and custom actions. */
  configureCard: ((cell: IssueCardCell, issueID: UUID) => void) | null = null;
  addIssue: ((status: IssueStatus) => void) | null = null;

  constructor() {
    super();
    this.columnView = new UICollectionView({ collectionViewLayout: BoardColumnCell.makeLayout() });
    this.symbolView.preferredSymbolConfiguration = UIImageSymbolConfiguration.withTextStyle('headline');
    this.symbolView.setContentHuggingPriority(UILayoutPriority.required, 'horizontal');
    this.titleLabel.font = UIFont.preferredFont('headline');
    this.titleLabel.adjustsFontForContentSizeCategory = true;
    this.titleLabel.accessibilityTraits = ['header'];
    this.countLabel.font = UIFont.preferredFont('subheadline');
    this.countLabel.adjustsFontForContentSizeCategory = true;
    this.countLabel.textColor = UIColor.secondaryLabel;
    if (this.addButton.configuration) this.addButton.configuration.image = 'plus';
    this.addButton.addAction(new UIAction({ handler: () => {
      this.addIssue?.(this.status);
    } }), { for: 'primaryActionTriggered' });
    this.addButton.setContentHuggingPriority(UILayoutPriority.required, 'horizontal');

    this.titleStack.addArrangedSubview(this.titleLabel);
    this.titleStack.addArrangedSubview(this.countLabel);
    for (const view of [this.symbolView, this.titleStack, new UIView(), this.addButton]) this.header.addArrangedSubview(view);
    this.updateHeaderForContentSize();
    this.registerForTraitChanges(['preferredContentSizeCategory'], (self) => {
      self.updateHeaderForContentSize();
    });
    this.header.spacing = 6;
    this.header.alignment = 'center';
    this.header.isLayoutMarginsRelativeArrangement = true;
    this.header.directionalLayoutMargins = { top: 4, leading: 4, bottom: 0, trailing: 0 };

    this.columnView.backgroundColor = UIColor.clear;
    this.columnView.dragInteractionEnabled = true;

    const stack = new UIStackView([this.header, this.columnView]);
    stack.axis = 'vertical';
    stack.spacing = 4;
    stack.translatesAutoresizingMaskIntoConstraints = false;
    this.contentView.addSubview(stack);
    NSLayoutConstraint.activate([
      stack.leadingAnchor.constraint({ equalTo: this.contentView.leadingAnchor }),
      stack.trailingAnchor.constraint({ equalTo: this.contentView.trailingAnchor }),
      stack.topAnchor.constraint({ equalTo: this.contentView.topAnchor }),
      stack.bottomAnchor.constraint({ equalTo: this.contentView.bottomAnchor }),
    ]);
    this.contentView.layer.cornerRadius = 12;
    this.contentView.layer.cornerCurve = 'continuous';
    this.accessibilityContainerType = 'semanticGroup';
    this.configureDataSource();
  }

  /**
   * §4.9: at accessibility sizes the header wraps. The title takes as many lines as it needs
   * and the count goes under it, so "In Progress" never truncates in a 340 pt column.
   */
  private updateHeaderForContentSize() {
    const isAccessibilitySize = this.traitCollection.isAccessibilityCategory;
    this.titleStack.axis = isAccessibilitySize ? 'vertical' : 'horizontal';
    this.titleStack.alignment = isAccessibilitySize ? 'leading' : 'firstBaseline';
    this.titleStack.spacing = isAccessibilitySize ? 0 : 6;
    this.titleLabel.numberOfLines = isAccessibilitySize ? 0 : 1;
  }

  /** Cards: item and group height `.estimated(96)`, 8 pt apart, insets 4/0/16/0. */
  private static makeLayout(): UICollectionViewCompositionalLayout {
    const size = new NSCollectionLayoutSize(NSCollectionLayoutDimension.fractionalWidth(1), NSCollectionLayoutDimension.estimated(96));
    const group = NSCollectionLayoutGroup.vertical(size, [new NSCollectionLayoutItem(size)]);
    const section = new NSCollectionLayoutSection(group);
    section.interGroupSpacing = 8;
    section.contentInsets = { top: 4, leading: 0, bottom: 16, trailing: 0 };
    return UICollectionViewCompositionalLayout.withSection(section);
  }

  private configureDataSource() {
    const cardRegistration = new UICollectionView.CellRegistration<IssueCardCell, UUID>((cell, _indexPath, issueID) => {
      this.configureCard?.(cell, issueID);
    }, IssueCardCell);
    this.#dataSource = new UICollectionViewDiffableDataSource<number, UUID>(this.columnView, (collectionView, indexPath, issueID) =>
      collectionView.dequeueConfiguredReusableCell(cardRegistration, indexPath, issueID));
  }

  configure(status: IssueStatus) {
    this.#status = status;
    this.symbolView.image = UIImage.systemImage(status.symbolName);
    this.symbolView.tintColor = status.color;
    this.titleLabel.text = status.title;
    this.addButton.accessibilityLabel = `Add Issue to ${status.title}`;
  }

  /** The column's cards by rank; "No Issues" (or "No Matching Issues") when empty. */
  applySnapshot(issueIDs: UUID[], options: { isFiltered: boolean; animatingDifferences: boolean }) {
    const { isFiltered, animatingDifferences } = options;
    const snapshot = new NSDiffableDataSourceSnapshot<number, UUID>();
    snapshot.appendSections([0]);
    snapshot.appendItems(issueIDs);
    const existing = new Set(this.dataSource.snapshot().itemIdentifiers);
    snapshot.reconfigureItems(issueIDs.filter((id) => existing.has(id)));
    this.dataSource.apply(snapshot, animatingDifferences);
    this.countLabel.text = String(issueIDs.length);
    this.accessibilityLabel = `${this.status.title}, ${issueIDs.length} ${issueIDs.length === 1 ? 'issue' : 'issues'}`;
    if (issueIDs.length === 0) {
      const empty = UIContentUnavailableConfiguration.empty();
      empty.text = isFiltered ? 'No Matching Issues' : 'No Issues';
      empty.textProperties.font = UIFont.preferredFont('subheadline');
      empty.textProperties.color = UIColor.secondaryLabel;
      this.columnView.backgroundView = new UIContentUnavailableView(empty);
    } else {
      this.columnView.backgroundView = null;
    }
  }

  /** The column under a drag tints its background `tertiarySystemFill`. */
  setDropHighlighted(highlighted: boolean) {
    this.contentView.backgroundColor = highlighted ? UIColor.tertiarySystemFill : UIColor.clear;
  }
}
define('projects-board-column-cell', BoardColumnCell);
