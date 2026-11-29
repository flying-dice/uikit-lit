import { decodeDate, type Fields, type JSONObject, type UUID } from './StoreDocument.js';

/** A global tag, displayed as `#name` (§2.6, D9). */
export class Label {
  id!: UUID;
  name!: string;
  createdAt!: Date;

  static readonly nameLimit = 30;

  /** The memberwise initializer. */
  constructor(fields: Omit<Fields<Label>, 'displayName'>) { Object.assign(this, fields); }
  copy(): Label { return new Label({ ...this }); }

  get displayName(): string { return '#' + this.name; }

  /** Lowercased, spaces become `-`, a leading `#` is stripped, at most 30 characters. */
  static normalizedName(raw: string): string {
    let name = raw.trim();
    while (name.startsWith('#')) name = name.slice(1);
    name = name.toLowerCase()
      .split(/[ \t]/)
      .filter((part) => part.length > 0)
      .join('-');
    return [...name].slice(0, Label.nameLimit).join('');
  }

  /** Decodable */
  static decode(json: JSONObject): Label {
    return new Label({ id: json.id as UUID, name: json.name as string, createdAt: decodeDate(json.createdAt) });
  }
}
