import { IssueType } from './IssueType.js';
import { IssueStatus } from './IssueStatus.js';
import { IssuePriority } from './IssuePriority.js';
import type { Issue } from './Issue.js';
import type { UUID } from './StoreDocument.js';

/**
 * The editable fields of an issue: what the Issue Editor edits and what `Store.createIssue`
 * and `Store.updateIssue` take. Dirty = differs from the initial draft (§4.11).
 */
export class IssueDraft {
  type: IssueType = IssueType.task;
  title = '';
  descriptionMarkdown = '';
  status: IssueStatus = IssueStatus.todo;
  priority: IssuePriority = IssuePriority.none;
  assigneeId: UUID | null = null;
  labelIds: UUID[] = [];
  dueDate: string | null = null;

  static readonly titleLimit = 200;
  static readonly descriptionLimit = 20_000;
  static readonly labelLimit = 10;

  /** `IssueDraft(type:title:status:)` or `IssueDraft(issue:)`. */
  constructor(init: { type?: IssueType; title?: string; status?: IssueStatus } | { issue: Issue } = {}) {
    if ('issue' in init) {
      const issue = init.issue;
      this.type = issue.type;
      this.title = issue.title;
      this.descriptionMarkdown = issue.descriptionMarkdown;
      this.status = issue.status;
      this.priority = issue.priority;
      this.assigneeId = issue.assigneeId;
      this.labelIds = [...issue.labelIds];
      this.dueDate = issue.dueDate;
    } else {
      this.type = init.type ?? IssueType.task;
      this.title = init.title ?? '';
      this.status = init.status ?? IssueStatus.todo;
    }
  }

  /** A value copy (Swift structs copy on assignment). */
  copy(): IssueDraft {
    const copy = new IssueDraft();
    Object.assign(copy, this, { labelIds: [...this.labelIds] });
    return copy;
  }

  /** Equatable */
  isEqual(other: IssueDraft): boolean {
    return this.type === other.type && this.title === other.title && this.descriptionMarkdown === other.descriptionMarkdown
      && this.status === other.status && this.priority === other.priority && this.assigneeId === other.assigneeId
      && this.labelIds.length === other.labelIds.length && this.labelIds.every((id, i) => id === other.labelIds[i])
      && this.dueDate === other.dueDate;
  }

  /** Title trimmed, single line (newlines are stripped), at most 200 characters. */
  get normalizedTitle(): string {
    return [...this.title.split(/\r\n|\r|\n|\u2028|\u2029/).join(' ').replace(/^[ \t]+|[ \t]+$/g, '')].slice(0, IssueDraft.titleLimit).join('');
  }

  get isValid(): boolean { return this.normalizedTitle.length > 0; }
}
