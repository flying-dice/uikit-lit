import {
  UIColor,
  type UIConfigurationState, type UIContentConfiguration, type UIContentView, type UIView,
} from 'uikit-lit';
import type { Issue } from '../../Model/Issue.js';
import { IssueStatus } from '../../Model/IssueStatus.js';
import { DateOnly } from '../../Model/DateOnly.js';
import type { Store } from '../../Store/Store.js';
import { DateText } from '../../Shared/DateText.js';
import { IssueCardContentView } from './IssueCardContentView.js';

/**
 * The board card's content (§4.9, custom code allowed by §1.6 #2): built only from `UILabel`,
 * `UIImageView` and `UIStackView`.
 *
 * Row 1: type symbol · key · trailing priority. Row 2: title (`.subheadline` semibold, 3 lines,
 * 6 at accessibility sizes). Row 3: labels · due date · avatar, stacked vertically at
 * accessibility sizes.
 */
export class IssueCardContentConfiguration implements UIContentConfiguration {
  typeSymbolName = 'checkmark.square.fill';
  typeColor: UIColor = UIColor.systemBlue;
  key = '';
  prioritySymbolName: string | null = null;
  priorityColor: UIColor = UIColor.systemGray;
  title = '';
  isDone = false;
  labelsText: string | null = null;
  dueText: string | null = null;
  dueColor: UIColor = UIColor.secondaryLabel;
  isOverdue = false;
  initials: string | null = null;
  isAccessibilitySize = false;

  /** A value copy (Swift structs copy on assignment). */
  copy(): IssueCardContentConfiguration {
    return Object.assign(new IssueCardContentConfiguration(), this);
  }

  static make(issue: Issue, options: { store: Store }): IssueCardContentConfiguration {
    const { store } = options;
    const configuration = new IssueCardContentConfiguration();
    configuration.typeSymbolName = issue.type.symbolName;
    configuration.typeColor = issue.type.color;
    configuration.key = store.key(issue);
    configuration.prioritySymbolName = issue.priority.symbolName;
    configuration.priorityColor = issue.priority.color;
    configuration.title = issue.title;
    configuration.isDone = issue.status === IssueStatus.done;
    const labels = issue.labelIds.flatMap((id) => store.label(id) ?? []).map((label) => label.displayName).sort();
    configuration.labelsText = labels.length === 0 ? null : labels.join(' ');
    const dueDate = issue.dueDate;
    const due = dueDate !== null ? DateOnly.date(dueDate) : null;
    if (dueDate !== null && due) {
      configuration.dueText = DateText.shortDate(due);
      switch (DateText.dueUrgency(dueDate, issue.status === IssueStatus.done)) {
        case 'overdue':
          configuration.dueColor = UIColor.systemRed;
          configuration.isOverdue = true;
          break;
        case 'soon': configuration.dueColor = UIColor.systemOrange; break;
        case 'normal': configuration.dueColor = UIColor.secondaryLabel; break;
      }
    }
    configuration.initials = (issue.assigneeId !== null ? store.person(issue.assigneeId) : null)?.initials ?? null;
    return configuration;
  }

  makeContentView(): UIView & UIContentView {
    return new IssueCardContentView(this);
  }

  updated(state: UIConfigurationState): IssueCardContentConfiguration {
    const updated = this.copy();
    updated.isAccessibilitySize = state.traitCollection.isAccessibilityCategory;
    return updated;
  }
}
