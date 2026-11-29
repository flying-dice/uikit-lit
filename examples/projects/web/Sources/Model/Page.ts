import { decodeDate, decodeOptionalDate, type Fields, type JSONObject, type UUID } from './StoreDocument.js';

/** A markdown wiki page (§2.4). `parentId` forms a tree per project. */
export class Page {
  id!: UUID;
  projectId!: UUID;
  parentId!: UUID | null;
  title!: string;
  bodyMarkdown!: string;
  sortIndex!: number;
  createdAt!: Date;
  updatedAt!: Date;
  lastViewedAt!: Date | null;

  /** The memberwise initializer. */
  constructor(fields: Fields<Page>) { Object.assign(this, fields); }
  copy(): Page { return new Page({ ...this }); }

  /** Decodable */
  static decode(json: JSONObject): Page {
    return new Page({
      id: json.id as UUID,
      projectId: json.projectId as UUID,
      parentId: (json.parentId as UUID | undefined) ?? null,
      title: json.title as string,
      bodyMarkdown: json.bodyMarkdown as string,
      sortIndex: json.sortIndex as number,
      createdAt: decodeDate(json.createdAt),
      updatedAt: decodeDate(json.updatedAt),
      lastViewedAt: decodeOptionalDate(json.lastViewedAt),
    });
  }
}
