import {
  CGRectMake, CGSizeZero, NSAttributedString, NSMutableAttributedString, NSTextAttachment, UICellAccessory, UIColor, UIFont, UIImage, UIImageSymbolConfiguration,
  UIImageView, UIListContentConfiguration, type UICollectionViewListCell, type UITraitCollection,
} from 'uikit-lit';
import type { Issue } from '../Model/Issue.js';
import { IssueStatus } from '../Model/IssueStatus.js';
import { IssuePriority } from '../Model/IssuePriority.js';
import { DateOnly } from '../Model/DateOnly.js';
import type { Store } from '../Store/Store.js';
import { SearchEngine } from '../Store/SearchEngine.js';
import { DateText } from './DateText.js';
import { InitialsAvatar } from './InitialsAvatar.js';

/**
 * One cell spec for issues, reused by Project Home, Backlog, Recent and Search (§4.1.2).
 * `UICollectionViewListCell` + `UIListContentConfiguration.subtitleCell()`.
 */
export abstract class IssueRow {
  static configure(cell: UICollectionViewListCell, options: { issue: Issue; context: IssueRow.Context; store: Store }) {
    const { issue, context, store } = options;
    const traits = cell.traitCollection;
    const isAccessibilitySize = traits.isAccessibilityCategory;
    const key = store.key(issue);

    const content = UIListContentConfiguration.subtitleCell();
    content.image = UIImage.systemImage(issue.type.symbolName);
    content.imageProperties.tintColor = issue.type.color;
    content.imageProperties.preferredSymbolConfiguration = UIImageSymbolConfiguration.withTextStyle('body');
    content.text = issue.title;
    content.textProperties.font = UIFont.preferredFont('body');
    if (typeof context === 'object' && 'search' in context) {
      const { words } = context.search;
      content.attributedText = SearchEngine.highlighted(issue.title, { words, font: UIFont.preferredFont('body'),
        color: issue.status === IssueStatus.done ? UIColor.secondaryLabel : UIColor.label });
    }
    content.textProperties.color = issue.status === IssueStatus.done ? UIColor.secondaryLabel : UIColor.label;
    content.textProperties.numberOfLines = isAccessibilitySize ? 0 : 2;
    // At accessibility sizes in compact width the trailing priority and avatar would leave
    // the title a word per line, so they lead the metadata line instead (§6 row 26).
    const inlinesAccessories = isAccessibilitySize && traits.horizontalSizeClass === 'compact';
    const secondary = IssueRow.secondaryText(issue, { key, context, store, traits });
    if (inlinesAccessories) {
      const combined = new NSMutableAttributedString(IssueRow.inlineAccessoryPrefix(issue, { store, traits }));
      combined.append(secondary);
      content.secondaryAttributedText = combined;
    } else {
      content.secondaryAttributedText = secondary;
    }
    content.secondaryTextProperties.font = UIFont.preferredFont('subheadline');
    content.secondaryTextProperties.color = UIColor.secondaryLabel;
    content.secondaryTextProperties.numberOfLines = isAccessibilitySize ? 2 : 1;
    cell.contentConfiguration = content;

    const accessories: UICellAccessory[] = [];
    if (typeof context === 'object' && 'recent' in context) {
      accessories.push(UICellAccessory.label(DateText.viewed(context.recent.viewedAt)));
    }
    const symbol = issue.priority.symbolName;
    if (!inlinesAccessories && symbol) {
      const imageView = new UIImageView(UIImage.systemImage(symbol, UIImageSymbolConfiguration.withTextStyle('body')));
      imageView.tintColor = issue.priority.color;
      accessories.push(UICellAccessory.customView(imageView, { placement: 'trailing' }));
    }
    const person = issue.assigneeId ? store.person(issue.assigneeId) : null;
    if (!inlinesAccessories && person) {
      const imageView = new UIImageView(InitialsAvatar.image(person.initials, InitialsAvatar.scaledSize(traits)));
      imageView.accessibilityLabel = person.name;
      accessories.push(UICellAccessory.customView(imageView, { placement: 'trailing' }));
    }
    accessories.push(UICellAccessory.disclosureIndicator({ displayed: 'whenNotEditing' }));
    if (context === 'backlog') {
      accessories.push(UICellAccessory.reorder({ displayed: 'whenEditing' }));
      accessories.unshift(UICellAccessory.multiselect({ displayed: 'whenEditing' }));
    }
    cell.accessories = accessories;

    cell.accessibilityLabel = `${key}, ${issue.type.title}, ${issue.title}`;
    cell.accessibilityValue = IssueRow.accessibilityValue(issue, store);
  }

  /** The priority symbol and initials avatar as text attachments: "!!! (AS) ". */
  private static inlineAccessoryPrefix(issue: Issue, options: { store: Store; traits: UITraitCollection }): NSAttributedString {
    const { store, traits } = options;
    const prefix = new NSMutableAttributedString();
    const symbol = issue.priority.symbolName;
    if (symbol) {
      const image = UIImage.systemImage(symbol, UIImageSymbolConfiguration.withTextStyle('subheadline'));
      prefix.append(new NSAttributedString({ attachment: new NSTextAttachment(image.withTintColor(issue.priority.color, 'alwaysOriginal')) }));
      prefix.append(new NSAttributedString(' '));
    }
    const person = issue.assigneeId ? store.person(issue.assigneeId) : null;
    if (person) {
      const attachment = new NSTextAttachment(InitialsAvatar.image(person.initials, InitialsAvatar.scaledSize(traits)));
      const font = UIFont.preferredFont('subheadline', traits);
      const size = attachment.image instanceof UIImage ? attachment.image.size : CGSizeZero;
      attachment.bounds = CGRectMake(0, (font.capHeight - size.height) / 2, size.width, size.height);
      prefix.append(new NSAttributedString({ attachment }));
      prefix.append(new NSAttributedString(' '));
    }
    return prefix;
  }

  private static secondaryText(issue: Issue, options: { key: string; context: IssueRow.Context; store: Store; traits: UITraitCollection }): NSAttributedString {
    const { key, context, store, traits } = options;
    const font = UIFont.preferredFont('subheadline', traits);
    const keyFont = UIFont.monospacedDigitSystemFont(font.pointSize, 'regular');
    const parts: NSAttributedString[] = [new NSAttributedString(key, { font: keyFont })];

    if (typeof context === 'object' && 'recent' in context) {
      const project = store.project(issue.projectId);
      if (project) {
        parts.push(new NSAttributedString(project.name));
      }
      parts.push(new NSAttributedString(issue.status.title));
    } else if (typeof context === 'object' && 'search' in context) {
      const { words, snippet } = context.search;
      if (snippet !== null) {
        return SearchEngine.highlighted(snippet, { words, font, color: UIColor.secondaryLabel });
      }
      parts.push(new NSAttributedString(issue.status.title));
      if (issue.dueDate) {
        parts.push(IssueRow.dueText(issue.dueDate, { isDone: issue.status === IssueStatus.done, font }));
      }
      const labels = issue.labelIds.flatMap((id) => store.label(id) ?? []).map((label) => label.displayName).sort();
      if (labels.length) {
        parts.push(new NSAttributedString(labels.join(' ')));
      }
    } else {
      if (issue.status === IssueStatus.inProgress) {
        parts.push(new NSAttributedString(issue.status.title, { foregroundColor: UIColor.systemBlue }));
      }
      if (issue.dueDate) {
        parts.push(IssueRow.dueText(issue.dueDate, { isDone: issue.status === IssueStatus.done, font }));
      }
      const labels = issue.labelIds.flatMap((id) => store.label(id) ?? []).map((label) => label.displayName).sort();
      if (labels.length) {
        parts.push(new NSAttributedString(labels.join(' ')));
      }
    }

    const result = new NSMutableAttributedString();
    parts.forEach((part, index) => {
      if (index > 0) result.append(new NSAttributedString(' · '));
      result.append(part);
    });
    return result;
  }

  /**
   * "Due Fri", in `systemRed` with a `calendar.badge.exclamationmark` attachment when
   * overdue, `systemOrange` when due today or tomorrow.
   */
  private static dueText(dueDate: string, options: { isDone: boolean; font: UIFont }): NSAttributedString {
    const text = new NSMutableAttributedString();
    let color: UIColor | null;
    switch (DateText.dueUrgency(dueDate, options.isDone)) {
      case 'overdue': {
        color = UIColor.systemRed;
        const symbol = UIImage.systemImage('calendar.badge.exclamationmark', UIImageSymbolConfiguration.withFont(options.font))
          .withTintColor(UIColor.systemRed, 'alwaysOriginal');
        const attachment = new NSTextAttachment(symbol);
        attachment.accessibilityLabel = 'Overdue';
        text.append(new NSAttributedString({ attachment }));
        text.append(new NSAttributedString(' '));
        break;
      }
      case 'soon':
        color = UIColor.systemOrange;
        break;
      case 'normal':
        color = null;
    }
    text.append(new NSAttributedString(DateText.due(dueDate)));
    if (color) {
      text.addAttribute('foregroundColor', color, { location: 0, length: text.length });
    }
    return text;
  }

  /** "In Progress, High priority, assigned to Ana Silva, due 12 December, labels: performance". */
  private static accessibilityValue(issue: Issue, store: Store): string {
    const parts = [issue.status.title];
    if (issue.priority !== IssuePriority.none) parts.push(`${issue.priority.title} priority`);
    const person = issue.assigneeId ? store.person(issue.assigneeId) : null;
    if (person) parts.push(`assigned to ${person.name}`);
    const due = issue.dueDate ? DateOnly.date(issue.dueDate) : null;
    if (due) {
      parts.push('due ' + due.toLocaleDateString(undefined, { day: 'numeric', month: 'long' }));
    }
    const labels = issue.labelIds.flatMap((id) => store.label(id) ?? []).map((label) => label.name).sort();
    if (labels.length) parts.push('labels: ' + labels.join(', '));
    return parts.join(', ');
  }
}

export declare namespace IssueRow {
  /**
   * `projectHome`: key · status (In Progress only, tinted) · due · labels.
   * `backlog`: as Project Home, plus `.reorder` and a leading `.multiselect` while editing (§4.8).
   * `{ search: { words, snippet } }`: title matches in bold; key · status (always) · due · labels, or a snippet when the
   * match is in the description (§4.16).
   * `{ recent: { viewedAt } }`: key · project · status, plus a `.label` accessory with when it was viewed (§4.6).
   */
  type Context = 'projectHome' | 'backlog' | { search: { words: string[]; snippet: string | null } } | { recent: { viewedAt: Date } };
}
