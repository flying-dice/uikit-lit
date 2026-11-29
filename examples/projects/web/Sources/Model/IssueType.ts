import { UIColor } from 'uikit-lit';

/** Issue types (§2.3). Colour is always paired with a distinct symbol shape (§8.5). */
export class IssueType {
  static readonly task = new IssueType('task');
  static readonly bug = new IssueType('bug');
  static readonly story = new IssueType('story');
  static readonly allCases: readonly IssueType[] = [IssueType.task, IssueType.bug, IssueType.story];

  private constructor(readonly rawValue: 'task' | 'bug' | 'story') {}
  /** IssueType(rawValue:) */
  static fromRawValue(rawValue: string): IssueType | null { return IssueType.allCases.find((c) => c.rawValue === rawValue) ?? null; }
  toJSON() { return this.rawValue; }

  get title(): string {
    switch (this) {
      case IssueType.task: return 'Task';
      case IssueType.bug: return 'Bug';
      default: return 'Story';
    }
  }

  get symbolName(): string {
    switch (this) {
      case IssueType.task: return 'checkmark.square.fill';
      case IssueType.bug: return 'ladybug.fill';
      default: return 'bookmark.fill';
    }
  }

  get color(): UIColor {
    switch (this) {
      case IssueType.task: return UIColor.systemBlue;
      case IssueType.bug: return UIColor.systemRed;
      default: return UIColor.systemGreen;
    }
  }
}
