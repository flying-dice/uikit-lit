import type { UUID } from './StoreDocument.js';

/** A row in Recent: an issue or a page, with when it was last viewed (§4.6). */
export class RecentItem {
  constructor(
    public kind: RecentItem.Kind,
    public id: UUID,
    public viewedAt: Date,
  ) {}
}

export declare namespace RecentItem {
  type Kind = 'issue' | 'page';
}
