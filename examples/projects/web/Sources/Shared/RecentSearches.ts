import { UserDefaults } from 'uikit-lit';

/** Case- and diacritic-insensitive equality (`compare(_:options: [.caseInsensitive, .diacriticInsensitive])`). */
function sameQuery(a: string, b: string): boolean {
  const fold = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase();
  return fold(a) === fold(b);
}

/**
 * Recent search strings (§4.16, §2.9): saved on Return or when a result is opened, at most 8,
 * deduplicated, per device (`UserDefaults`).
 */
export abstract class RecentSearches {
  private static readonly key = 'search.recent';
  static readonly limit = 8;

  static get all(): string[] {
    return UserDefaults.standard.stringArray(RecentSearches.key) ?? [];
  }

  static add(query: string) {
    const trimmed = query.replace(/^[ \t]+|[ \t]+$/g, '');
    if (trimmed.length === 0) return;
    const queries = RecentSearches.all.filter((q) => !sameQuery(q, trimmed));
    queries.unshift(trimmed);
    UserDefaults.standard.set(queries.slice(0, RecentSearches.limit), { forKey: RecentSearches.key });
  }

  static remove(query: string) {
    UserDefaults.standard.set(RecentSearches.all.filter((q) => q !== query), { forKey: RecentSearches.key });
  }

  static clear() {
    UserDefaults.standard.removeObject(RecentSearches.key);
  }
}
