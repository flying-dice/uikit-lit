import { Project } from './Project.js';
import { Issue } from './Issue.js';
import { Page } from './Page.js';
import { Person } from './Person.js';
import { Label } from './Label.js';
import { StoreChange } from '../Store/StoreChange.js';

/** Foundation's UUID, as its `uuidString`. New values come from `crypto.randomUUID()`. */
export type UUID = string;
/** The stored properties of a model struct: what its memberwise initializer takes. */
export type Fields<T> = { [K in keyof T as T[K] extends (...args: never[]) => unknown ? never : K]: T[K] };
export type JSONObject = Record<string, unknown>;

/**
 * The whole data set: one JSON document (§2.7, D19).
 * `{ schemaVersion: 1, projects: [], issues: [], pages: [], people: [], labels: [], seededAt }`
 */
export class StoreDocument {
  static readonly currentSchemaVersion = 1;

  schemaVersion = StoreDocument.currentSchemaVersion;
  projects: Project[] = [];
  issues: Issue[] = [];
  pages: Page[] = [];
  people: Person[] = [];
  labels: Label[] = [];
  seededAt: Date | null = null;

  /** A value copy: Swift structs copy on assignment, so `var after = document` is `document.copy()` here. */
  copy(): StoreDocument {
    const copy = new StoreDocument();
    copy.schemaVersion = this.schemaVersion;
    copy.projects = this.projects.map((p) => p.copy());
    copy.issues = this.issues.map((i) => i.copy());
    copy.pages = this.pages.map((p) => p.copy());
    copy.people = this.people.map((p) => p.copy());
    copy.labels = this.labels.map((l) => l.copy());
    copy.seededAt = this.seededAt;
    return copy;
  }

  /** The IDs that differ between two documents: inserted, removed or changed. */
  static changes(old: StoreDocument, to: StoreDocument): StoreChange {
    return new StoreChange({
      projectIDs: changedIDs(old.projects, to.projects),
      issueIDs: changedIDs(old.issues, to.issues),
      pageIDs: changedIDs(old.pages, to.pages),
      personIDs: changedIDs(old.people, to.people),
      labelIDs: changedIDs(old.labels, to.labels),
    });
  }

  /**
   * Copies the entities named in `change` from `source` into this document:
   * replaced if both have them, re-inserted if only `source` has them, removed otherwise.
   */
  restore(change: StoreChange, source: StoreDocument) {
    this.projects = restore(this.projects, change.projectIDs, source.projects);
    this.issues = restore(this.issues, change.issueIDs, source.issues);
    this.pages = restore(this.pages, change.pageIDs, source.pages);
    this.people = restore(this.people, change.personIDs, source.people);
    this.labels = restore(this.labels, change.labelIDs, source.labels);
  }

  /** Decodable */
  static decode(json: JSONObject): StoreDocument {
    const document = new StoreDocument();
    document.schemaVersion = json.schemaVersion as number;
    document.projects = (json.projects as JSONObject[]).map(Project.decode);
    document.issues = (json.issues as JSONObject[]).map(Issue.decode);
    document.pages = (json.pages as JSONObject[]).map(Page.decode);
    document.people = (json.people as JSONObject[]).map(Person.decode);
    document.labels = (json.labels as JSONObject[]).map(Label.decode);
    document.seededAt = decodeOptionalDate(json.seededAt);
    return document;
  }
}

function changedIDs<T extends { id: UUID }>(old: T[], to: T[]): Set<UUID> {
  const oldByID = new Map<UUID, T>();
  for (const item of old) if (!oldByID.has(item.id)) oldByID.set(item.id, item);
  const newByID = new Map<UUID, T>();
  for (const item of to) if (!newByID.has(item.id)) newByID.set(item.id, item);
  const ids = new Set<UUID>();
  for (const [id, value] of newByID) if (!isEqual(oldByID.get(id), value)) ids.add(id);
  for (const id of oldByID.keys()) if (!newByID.has(id)) ids.add(id);
  return ids;
}

function restore<T extends { id: UUID; copy(): T }>(items: T[], ids: ReadonlySet<UUID>, source: T[]): T[] {
  if (ids.size === 0) return items;
  return [...items.filter((item) => !ids.has(item.id)), ...source.filter((item) => ids.has(item.id)).map((item) => item.copy())];
}

/**
 * Equatable for model values: equal stored properties. Dates compare by instant; enum cases are singletons, so they
 * compare by identity.
 */
export function isEqual(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => isEqual(x, b[i]));
  if (a && b && typeof a === 'object' && typeof b === 'object' && Object.getPrototypeOf(a) === Object.getPrototypeOf(b) && !('rawValue' in a)) {
    const ka = Object.keys(a), kb = Object.keys(b);
    return ka.length === kb.length && ka.every((k) => isEqual((a as JSONObject)[k], (b as JSONObject)[k]));
  }
  return false;
}

/** The store's date decoding strategy: ISO 8601 with fractional seconds. */
export function decodeDate(value: unknown): Date {
  const date = new Date(value as string);
  if (typeof value !== 'string' || Number.isNaN(date.getTime())) throw new Error(`Not an ISO 8601 date: ${String(value)}`);
  return date;
}
export function decodeOptionalDate(value: unknown): Date | null {
  return value === null || value === undefined ? null : decodeDate(value);
}
