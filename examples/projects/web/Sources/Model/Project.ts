import { ProjectColor } from './ProjectColor.js';
import { decodeDate, decodeOptionalDate, type Fields, type JSONObject, type UUID } from './StoreDocument.js';

/** A container for issues and pages (§2.2). */
export class Project {
  id!: UUID;
  name!: string;
  key!: string;
  summary!: string;
  symbolName!: string;
  color!: ProjectColor;
  sortIndex!: number;
  nextIssueNumber!: number;
  isArchived!: boolean;
  archivedAt!: Date | null;
  createdAt!: Date;
  updatedAt!: Date;

  static readonly nameLimit = 50;
  static readonly summaryLimit = 200;

  /** The memberwise initializer. */
  constructor(fields: Fields<Project>) { Object.assign(this, fields); }
  copy(): Project { return new Project({ ...this }); }

  /** `^[A-Z][A-Z0-9]{1,4}$`: 2–5 characters, starting with a letter. */
  static isValidKey(key: string): boolean {
    return /^[A-Z][A-Z0-9]{1,4}$/.test(key);
  }

  /**
   * Suggests a key from a name: initials for several words ("Website Relaunch" → WR),
   * the first three letters for one word ("Mobile" → MOB).
   */
  static suggestedKey(name: string): string {
    const words = name.toUpperCase()
      .split(/[^\p{L}\p{M}\p{N}]+/u)
      .filter((word) => word.length > 0)
      .map((word) => [...word].filter((ch) => (ch >= 'A' && ch <= 'Z') || (ch >= '0' && ch <= '9')).join(''))
      .filter((word) => word.length > 0);
    const first = words[0];
    if (first === undefined) return '';
    let raw: string;
    if (words.length === 1) {
      raw = first.slice(0, 3);
    } else {
      raw = words.map((word) => word[0]).slice(0, 5).join('');
    }
    // A key must start with a letter.
    const trimmed = raw.replace(/^[^A-Z]+/, '');
    return trimmed;
  }

  /** Decodable */
  static decode(json: JSONObject): Project {
    return new Project({
      id: json.id as UUID,
      name: json.name as string,
      key: json.key as string,
      summary: json.summary as string,
      symbolName: json.symbolName as string,
      color: ProjectColor.fromRawValue(json.color as string) ?? ProjectColor.blue,
      sortIndex: json.sortIndex as number,
      nextIssueNumber: json.nextIssueNumber as number,
      isArchived: json.isArchived as boolean,
      archivedAt: decodeOptionalDate(json.archivedAt),
      createdAt: decodeDate(json.createdAt),
      updatedAt: decodeDate(json.updatedAt),
    });
  }
}
