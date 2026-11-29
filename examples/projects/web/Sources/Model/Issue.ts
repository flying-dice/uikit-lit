import { Calendar } from 'uikit-lit';
import { DateOnly } from './DateOnly.js';
import { IssueType } from './IssueType.js';
import { IssueStatus } from './IssueStatus.js';
import { IssuePriority } from './IssuePriority.js';
import { decodeDate, decodeOptionalDate, type Fields, type JSONObject, type UUID } from './StoreDocument.js';
import { AppClock } from '../App/AppClock.js';

/** Any tracked item (§2.3). The displayed key is derived: `"${project.key}-${number}"`. */
export class Issue {
  id!: UUID;
  projectId!: UUID;
  number!: number;
  type!: IssueType;
  title!: string;
  descriptionMarkdown!: string;
  status!: IssueStatus;
  priority!: IssuePriority;
  assigneeId!: UUID | null;
  labelIds!: UUID[];
  /** Date-only, `yyyy-MM-dd`, read in the user's calendar (see `DateOnly`). */
  dueDate!: string | null;
  rank!: number;
  createdAt!: Date;
  updatedAt!: Date;
  completedAt!: Date | null;
  lastViewedAt!: Date | null;

  /** The memberwise initializer. */
  constructor(fields: Fields<Issue>) { Object.assign(this, fields); }
  /** A value copy (Swift structs copy on assignment). */
  copy(): Issue { return new Issue({ ...this, labelIds: [...this.labelIds] }); }

  /** Overdue = `dueDate < today && status != done`. */
  isOverdue(today: Date = AppClock.now, calendar: Calendar = Calendar.current): boolean {
    const due = this.dueDate ? DateOnly.date(this.dueDate, calendar) : null;
    if (!this.status.isOpen || !due) return false;
    return due < calendar.startOfDay(today);
  }

  /** Decodable */
  static decode(json: JSONObject): Issue {
    return new Issue({
      id: json.id as UUID,
      projectId: json.projectId as UUID,
      number: json.number as number,
      type: IssueType.fromRawValue(json.type as string) ?? IssueType.task,
      title: json.title as string,
      descriptionMarkdown: json.descriptionMarkdown as string,
      status: IssueStatus.fromRawValue(json.status as string) ?? IssueStatus.todo,
      priority: IssuePriority.fromRawValue(json.priority as string) ?? IssuePriority.none,
      assigneeId: (json.assigneeId as UUID | undefined) ?? null,
      labelIds: [...(json.labelIds as UUID[])],
      dueDate: (json.dueDate as string | undefined) ?? null,
      rank: json.rank as number,
      createdAt: decodeDate(json.createdAt),
      updatedAt: decodeDate(json.updatedAt),
      completedAt: decodeOptionalDate(json.completedAt),
      lastViewedAt: decodeOptionalDate(json.lastViewedAt),
    });
  }
}
