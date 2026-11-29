import { UIColor } from 'uikit-lit';

/** The fixed workflow (D5): To Do, In Progress, Done, always in this order. */
export class IssueStatus {
  static readonly todo = new IssueStatus('todo');
  static readonly inProgress = new IssueStatus('inProgress');
  static readonly done = new IssueStatus('done');
  static readonly allCases: readonly IssueStatus[] = [IssueStatus.todo, IssueStatus.inProgress, IssueStatus.done];

  private constructor(readonly rawValue: 'todo' | 'inProgress' | 'done') {}
  /** IssueStatus(rawValue:) */
  static fromRawValue(rawValue: string): IssueStatus | null { return IssueStatus.allCases.find((c) => c.rawValue === rawValue) ?? null; }
  toJSON() { return this.rawValue; }

  get title(): string {
    switch (this) {
      case IssueStatus.todo: return 'To Do';
      case IssueStatus.inProgress: return 'In Progress';
      default: return 'Done';
    }
  }

  get symbolName(): string {
    switch (this) {
      case IssueStatus.todo: return 'circle';
      case IssueStatus.inProgress: return 'circle.lefthalf.filled';
      default: return 'checkmark.circle.fill';
    }
  }

  get color(): UIColor {
    switch (this) {
      case IssueStatus.todo: return UIColor.secondaryLabel;
      case IssueStatus.inProgress: return UIColor.systemBlue;
      default: return UIColor.systemGreen;
    }
  }

  get isOpen(): boolean { return this !== IssueStatus.done; }
}
