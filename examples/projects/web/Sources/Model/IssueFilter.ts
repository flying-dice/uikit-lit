import { UserDefaults } from 'uikit-lit';
import { IssueType } from './IssueType.js';
import type { Issue } from './Issue.js';
import type { UUID } from './StoreDocument.js';

/** `IssueFilter.Assignee`: Anyone, Unassigned, or one person. */
export type IssueFilterAssignee = 'anyone' | 'unassigned' | { person: UUID };

/**
 * The Backlog and Board filter (§4.8): issue types, and Anyone / Unassigned / one person.
 * Kept per project and per screen in `UserDefaults` (§2.9).
 */
export class IssueFilter {
  types: Set<IssueType> = new Set(IssueType.allCases);
  assignee: IssueFilterAssignee = 'anyone';

  /** A value copy (Swift structs copy on assignment). */
  copy(): IssueFilter {
    const copy = new IssueFilter();
    copy.types = new Set(this.types);
    copy.assignee = typeof this.assignee === 'object' ? { person: this.assignee.person } : this.assignee;
    return copy;
  }

  /** Equatable */
  isEqual(other: IssueFilter): boolean {
    const sameTypes = this.types.size === other.types.size && [...this.types].every((t) => other.types.has(t));
    const a = this.assignee, b = other.assignee;
    const sameAssignee = typeof a === 'object' && typeof b === 'object' ? a.person === b.person : a === b;
    return sameTypes && sameAssignee;
  }

  get isActive(): boolean { return !this.isEqual(new IssueFilter()); }

  matches(issue: Issue): boolean {
    if (!this.types.has(issue.type)) return false;
    const assignee = this.assignee;
    if (assignee === 'anyone') return true;
    if (assignee === 'unassigned') return issue.assigneeId === null;
    return issue.assigneeId === assignee.person;
  }

  static load(key: string): IssueFilter {
    const data = UserDefaults.standard.string(key);
    if (!data) return new IssueFilter();
    try { return IssueFilter.decode(JSON.parse(data)); } catch { return new IssueFilter(); }
  }

  save(key: string) {
    UserDefaults.standard.set(JSON.stringify(this.encode()), { forKey: key });
  }

  /** Codable, in the shape Swift's synthesized coding uses. */
  encode(): { types: string[]; assignee: Record<string, Record<string, string>> } {
    const a = this.assignee;
    return {
      types: [...this.types].map((t) => t.rawValue),
      assignee: typeof a === 'object' ? { person: { _0: a.person } } : { [a]: {} },
    };
  }

  static decode(json: { types?: string[]; assignee?: Record<string, Record<string, string>> }): IssueFilter {
    const filter = new IssueFilter();
    if (!Array.isArray(json.types) || !json.assignee) throw new Error('IssueFilter: invalid data');
    filter.types = new Set(json.types.map((raw) => IssueType.fromRawValue(raw)).filter((t): t is IssueType => t !== null));
    const [kind, value] = Object.entries(json.assignee)[0] ?? [];
    filter.assignee = kind === 'person' && value?._0 ? { person: value._0 } : kind === 'unassigned' ? 'unassigned' : 'anyone';
    return filter;
  }
}
