import { UserDefaults } from 'uikit-lit';
import type { UUID } from '../Model/StoreDocument.js';
import type { Store } from '../Store/Store.js';

/**
 * The page tree's expansion state per project (§2.9), in `UserDefaults`. Until the user expands
 * or collapses something, the parents of recently viewed pages start expanded.
 */
export abstract class PageTreeExpansion {
  private static key(projectID: UUID): string { return `pages.expanded.${projectID}`; }

  static expandedIDs(options: { in: UUID; store: Store }): Set<UUID> {
    const { in: projectID, store } = options;
    const saved = UserDefaults.standard.stringArray(PageTreeExpansion.key(projectID));
    if (saved) {
      return new Set(saved);
    }
    const viewed = store.pages(projectID).filter((page) => page.lastViewedAt !== null);
    return new Set(viewed.flatMap((page) => store.ancestorPages(page.id).map((ancestor) => ancestor.id)));
  }

  static setExpanded(expanded: boolean, options: { pageID: UUID; in: UUID; store: Store }) {
    const { pageID, in: projectID, store } = options;
    const ids = PageTreeExpansion.expandedIDs({ in: projectID, store });
    if (expanded) { ids.add(pageID); } else { ids.delete(pageID); }
    UserDefaults.standard.set([...ids], { forKey: PageTreeExpansion.key(projectID) });
  }
}
