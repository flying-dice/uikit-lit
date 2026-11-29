import type { UUID } from '../Model/StoreDocument.js';

/** The payload of `Store.didChangeNotification`: the IDs a mutation touched (§2.7). */
export class StoreChange {
  projectIDs: Set<UUID>;
  issueIDs: Set<UUID>;
  pageIDs: Set<UUID>;
  personIDs: Set<UUID>;
  labelIDs: Set<UUID>;

  constructor(init: { projectIDs?: Set<UUID>; issueIDs?: Set<UUID>; pageIDs?: Set<UUID>; personIDs?: Set<UUID>; labelIDs?: Set<UUID> } = {}) {
    this.projectIDs = init.projectIDs ?? new Set();
    this.issueIDs = init.issueIDs ?? new Set();
    this.pageIDs = init.pageIDs ?? new Set();
    this.personIDs = init.personIDs ?? new Set();
    this.labelIDs = init.labelIDs ?? new Set();
  }

  get allIDs(): Set<UUID> {
    return new Set([...this.projectIDs, ...this.issueIDs, ...this.pageIDs, ...this.personIDs, ...this.labelIDs]);
  }

  get isEmpty(): boolean { return this.allIDs.size === 0; }

  /** Equatable */
  equals(other: StoreChange): boolean {
    const same = (a: Set<UUID>, b: Set<UUID>) => a.size === b.size && [...a].every((id) => b.has(id));
    return same(this.projectIDs, other.projectIDs) && same(this.issueIDs, other.issueIDs) && same(this.pageIDs, other.pageIDs)
      && same(this.personIDs, other.personIDs) && same(this.labelIDs, other.labelIDs);
  }
}
