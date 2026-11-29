import { decodeDate, type Fields, type JSONObject, type UUID } from './StoreDocument.js';

/** A name in the local People list, used for assignees (§2.5). */
export class Person {
  id!: UUID;
  name!: string;
  createdAt!: Date;

  static readonly nameLimit = 60;

  /** The memberwise initializer. */
  constructor(fields: Omit<Fields<Person>, 'initials'>) { Object.assign(this, fields); }
  copy(): Person { return new Person({ ...this }); }

  /** The first letter of the first two words, uppercased ("Ana Silva" → AS, "Dev" → D). */
  get initials(): string {
    return this.name.split(' ').filter((word) => word.length > 0).slice(0, 2).map((word) => [...word][0].toUpperCase()).join('');
  }

  /** Decodable */
  static decode(json: JSONObject): Person {
    return new Person({ id: json.id as UUID, name: json.name as string, createdAt: decodeDate(json.createdAt) });
  }
}
