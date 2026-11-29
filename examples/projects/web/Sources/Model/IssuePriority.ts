import { UIColor } from 'uikit-lit';

/** Priorities (D10), in the Reminders vocabulary. "None" keeps rows quiet. */
export class IssuePriority {
  static readonly none = new IssuePriority('none');
  static readonly low = new IssuePriority('low');
  static readonly medium = new IssuePriority('medium');
  static readonly high = new IssuePriority('high');
  static readonly allCases: readonly IssuePriority[] = [IssuePriority.none, IssuePriority.low, IssuePriority.medium, IssuePriority.high];

  private constructor(readonly rawValue: 'none' | 'low' | 'medium' | 'high') {}
  /** IssuePriority(rawValue:) */
  static fromRawValue(rawValue: string): IssuePriority | null { return IssuePriority.allCases.find((c) => c.rawValue === rawValue) ?? null; }
  toJSON() { return this.rawValue; }

  get title(): string {
    switch (this) {
      case IssuePriority.none: return 'None';
      case IssuePriority.low: return 'Low';
      case IssuePriority.medium: return 'Medium';
      default: return 'High';
    }
  }

  /** The row symbol. `null` for None, which shows nothing in rows. */
  get symbolName(): string | null {
    switch (this) {
      case IssuePriority.none: return null;
      case IssuePriority.low: return 'exclamationmark';
      case IssuePriority.medium: return 'exclamationmark.2';
      default: return 'exclamationmark.3';
    }
  }

  get color(): UIColor {
    switch (this) {
      case IssuePriority.none: case IssuePriority.low: return UIColor.systemGray;
      case IssuePriority.medium: return UIColor.systemOrange;
      default: return UIColor.systemRed;
    }
  }
}
