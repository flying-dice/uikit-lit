import { NSLayoutConstraint, UICollectionViewListCell, UIListContentConfiguration, UIListContentView, UIProgressView, define } from 'uikit-lit';

/**
 * Project Home's summary row (§4.5): a list cell whose `contentView` hosts a standalone
 * `UIListContentView` (`subtitleCell`: tile, summary, "3 of 9 done · 1 due soon") above a
 * `UIProgressView` tinted with the project colour. Not selectable.
 */
export class ProjectSummaryCell extends UICollectionViewListCell {
  readonly listContentView = new UIListContentView(UIListContentConfiguration.subtitleCell());
  readonly progressView = new UIProgressView('default');

  constructor() {
    super();
    this.listContentView.translatesAutoresizingMaskIntoConstraints = false;
    this.progressView.translatesAutoresizingMaskIntoConstraints = false;
    this.contentView.addSubview(this.listContentView);
    this.contentView.addSubview(this.progressView);
    const margins = this.contentView.layoutMarginsGuide;
    NSLayoutConstraint.activate([
      this.listContentView.topAnchor.constraint({ equalTo: this.contentView.topAnchor }),
      this.listContentView.leadingAnchor.constraint({ equalTo: this.contentView.leadingAnchor }),
      this.listContentView.trailingAnchor.constraint({ equalTo: this.contentView.trailingAnchor }),
      this.progressView.topAnchor.constraint({ equalTo: this.listContentView.bottomAnchor }),
      this.progressView.leadingAnchor.constraint({ equalTo: margins.leadingAnchor }),
      this.progressView.trailingAnchor.constraint({ equalTo: margins.trailingAnchor }),
      this.progressView.bottomAnchor.constraint({ equalTo: margins.bottomAnchor }),
    ]);
  }
}
define('projects-project-summary-cell', ProjectSummaryCell);
