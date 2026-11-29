import { UIColor, UIContentUnavailableConfiguration, UIViewController, define, type UIContentUnavailableConfigurationState } from 'uikit-lit';
import type { UUID } from '../../Model/StoreDocument.js';
import { Store } from '../../Store/Store.js';

/**
 * Read an issue and change its fields at once (§4.10).
 * Placeholder until M2: navigation works, the screen itself comes later.
 */
export class IssueDetailViewController extends UIViewController {
  private readonly store = Store.shared;

  constructor(readonly issueID: UUID) {
    super();
  }

  override viewDidLoad() {
    super.viewDidLoad();
    const issue = this.store.issue(this.issueID);
    this.title = issue ? this.store.key(issue) : '';
    this.navigationItem.largeTitleDisplayMode = 'never';
    this.view.backgroundColor = UIColor.systemGroupedBackground;
  }

  /** `lastViewedAt` is set in `viewDidAppear` (§4.10); it drives Recent. */
  override viewDidAppear(animated: boolean) {
    super.viewDidAppear(animated);
    this.store.markIssueViewed(this.issueID);
  }

  override updateContentUnavailableConfiguration(_state: UIContentUnavailableConfigurationState) {
    const configuration = UIContentUnavailableConfiguration.empty();
    configuration.image = 'checkmark.square';
    configuration.text = this.store.issue(this.issueID)?.title ?? null;
    configuration.secondaryText = 'Arrives in milestone M2.';
    this.contentUnavailableConfiguration = configuration;
  }
}
define('projects-issue-detail-view-controller', IssueDetailViewController);
