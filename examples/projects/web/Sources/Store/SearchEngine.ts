import { NSMutableAttributedString, UIColor, UIFont } from 'uikit-lit';
import type { UUID } from '../Model/StoreDocument.js';
import type { Store } from './Store.js';

/** Case- and diacritic-folded text, for Foundation's localized standard comparisons. */
function fold(text: string): string {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase();
}

/**
 * `localizedStandardRange(of:)`: the range of `word` in `text`, case- and diacritic-insensitively, as start and end
 * offsets into `text`, or null.
 */
function localizedStandardRange(text: string, word: string): { start: number; end: number } | null {
  // Fold character by character so offsets map back to the original text.
  const map: number[] = [];
  let folded = '';
  for (let i = 0; i < text.length; i++) {
    const piece = fold(text[i]);
    for (let j = 0; j < piece.length; j++) map.push(i);
    folded += piece;
  }
  const needle = fold(word);
  if (needle.length === 0) return null;
  const at = folded.indexOf(needle);
  if (at < 0) return null;
  return { start: map[at], end: map[at + needle.length - 1] + 1 };
}

/**
 * Search across issues and pages in active projects (§4.16): an in-memory scan, no index (§2.7).
 *
 * - Every query word must appear (AND), compared case- and diacritic-insensitively with
 *   `localizedStandardRange(of:)`.
 * - Issues search key, title, description and label names; pages search title and body.
 * - Relevance tiers: exact key › title prefix › title contains › label › description or body.
 *   Ties go to the most recent `updatedAt`.
 * - A typed issue key (`mob-4`) that exists is offered as **Go To**.
 */
export abstract class SearchEngine {
  static words(query: string): string[] {
    return query.split(/\s+/u).filter((w) => w.length > 0);
  }

  static search(query: string, options: { in: Store }): SearchEngine.Results {
    const store = options.in;
    const words = SearchEngine.words(query);
    const results = new SearchEngine.Results({ words });
    if (words.length === 0) return results;
    const trimmed = query.replace(/^[ \t]+|[ \t]+$/g, '');
    if (/^[A-Za-z][A-Za-z0-9]{1,4}-[0-9]+$/.test(trimmed)) {
      results.goTo = store.issueWithKey(trimmed)?.id ?? null;
    }
    const active = new Set(store.activeProjects.map((p) => p.id));

    for (const issue of store.document.issues) {
      if (!active.has(issue.projectId)) continue;
      const key = store.key(issue);
      const labels = issue.labelIds.flatMap((id) => store.label(id) ?? []).map((l) => l.name);
      const fields = [key, issue.title, issue.descriptionMarkdown, ...labels];
      if (!words.every((word) => fields.some((f) => localizedStandardRange(f, word) !== null))) continue;
      let tier: SearchEngine.Tier;
      if (key.toLowerCase() === trimmed.toLowerCase()) {
        tier = 'exactKey';
      } else if (SearchEngine.hasPrefix(issue.title, trimmed)) {
        tier = 'titlePrefix';
      } else if (words.every((w) => localizedStandardRange(issue.title, w) !== null)) {
        tier = 'titleContains';
      } else if (words.some((word) => labels.some((l) => localizedStandardRange(l, word) !== null))) {
        tier = 'label';
      } else {
        tier = 'body';
      }
      const snippet = tier === 'body' ? SearchEngine.snippet(issue.descriptionMarkdown, { matching: words }) : null;
      results.issues.push({ id: issue.id, tier, snippet });
    }

    for (const page of store.document.pages) {
      if (!active.has(page.projectId)) continue;
      const fields = [page.title, page.bodyMarkdown];
      if (!words.every((word) => fields.some((f) => localizedStandardRange(f, word) !== null))) continue;
      let tier: SearchEngine.Tier;
      if (SearchEngine.hasPrefix(page.title, trimmed)) {
        tier = 'titlePrefix';
      } else if (words.every((w) => localizedStandardRange(page.title, w) !== null)) {
        tier = 'titleContains';
      } else {
        tier = 'body';
      }
      const snippet = tier === 'body' ? SearchEngine.snippet(page.bodyMarkdown, { matching: words }) : null;
      results.pages.push({ id: page.id, tier, snippet });
    }

    const rank = SearchEngine.tierOrder;
    results.issues.sort((a, b) => (a.tier !== b.tier ? rank.indexOf(a.tier) - rank.indexOf(b.tier)
      : (store.issue(b.id)?.updatedAt.getTime() ?? -Infinity) - (store.issue(a.id)?.updatedAt.getTime() ?? -Infinity)));
    results.pages.sort((a, b) => (a.tier !== b.tier ? rank.indexOf(a.tier) - rank.indexOf(b.tier)
      : (store.page(b.id)?.updatedAt.getTime() ?? -Infinity) - (store.page(a.id)?.updatedAt.getTime() ?? -Infinity)));
    return results;
  }

  /** `Tier: Comparable`: the order of the tiers. */
  static readonly tierOrder: readonly SearchEngine.Tier[] = ['exactKey', 'titlePrefix', 'titleContains', 'label', 'body'];

  /** `range(of:options: [.anchored, .caseInsensitive, .diacriticInsensitive])`. */
  private static hasPrefix(text: string, query: string): boolean {
    return fold(text).startsWith(fold(query));
  }

  /** "…download offline maps for…": about 40 characters around the first matching word, on one line. */
  static snippet(text: string, options: { matching: string[]; context?: number }): string | null {
    const context = options.context ?? 40;
    const flat = text.split(/\r\n|\r|\n|\u2028|\u2029/).join(' ');
    let range: { start: number; end: number } | null = null;
    for (const word of options.matching) {
      range = localizedStandardRange(flat, word);
      if (range) break;
    }
    if (!range) return null;
    const half = Math.max(0, Math.trunc((context - (range.end - range.start)) / 2));
    const start = Math.max(0, range.start - half);
    const end = Math.min(flat.length, range.end + half);
    let snippet = flat.slice(start, end).replace(/^[ \t]+|[ \t]+$/g, '');
    if (start > 0) snippet = '…' + snippet;
    if (end < flat.length) snippet += '…';
    return snippet;
  }

  /**
   * `text` with every occurrence of the query words in bold (a font trait, not a colour, so it
   * works with Increase Contrast).
   */
  static highlighted(text: string, options: { words: string[]; font: UIFont; color?: UIColor }): NSMutableAttributedString {
    const { words, font } = options;
    const result = new NSMutableAttributedString(text, { font, foregroundColor: options.color ?? UIColor.label });
    const bold = UIFont.fontWithDescriptor(font.fontDescriptor.withSymbolicTraits(['traitBold']) ?? font.fontDescriptor, font.pointSize);
    for (const word of words) {
      if (word.length === 0) continue;
      let from = 0;
      for (;;) {
        const range = localizedStandardRange(text.slice(from), word);
        if (!range) break;
        result.addAttribute('font', bold, { location: from + range.start, length: range.end - range.start });
        from += range.end;
      }
    }
    return result;
  }
}

export declare namespace SearchEngine {
  /** `Scope`: All · Issues · Pages, the scope bar's segments. */
  type Scope = 'all' | 'issues' | 'pages';
  /** `Tier: Comparable` (see `tierOrder`). */
  type Tier = 'exactKey' | 'titlePrefix' | 'titleContains' | 'label' | 'body';
  /** `Hit` */
  interface Hit {
    id: UUID;
    tier: Tier;
    /** About 40 characters of context around the first match, when the match is in the description or body. */
    snippet: string | null;
  }
}

/** `SearchEngine.Scope` values and titles. */
export const SearchScope = {
  allCases: ['all', 'issues', 'pages'] as const satisfies readonly SearchEngine.Scope[],
  title(scope: SearchEngine.Scope): string {
    switch (scope) {
      case 'all': return 'All';
      case 'issues': return 'Issues';
      case 'pages': return 'Pages';
    }
  },
  /** `Scope(rawValue:)` for the segment index. */
  fromRawValue(rawValue: number): SearchEngine.Scope | null { return SearchScope.allCases[rawValue] ?? null; },
  rawValue(scope: SearchEngine.Scope): number { return SearchScope.allCases.indexOf(scope); },
};

// `SearchEngine.Results` lives on the class so it reads as in Swift.
// eslint-disable-next-line @typescript-eslint/no-namespace
export namespace SearchEngine {
  /** `Results` */
  export class Results {
    words: string[] = [];
    goTo: UUID | null = null;
    issues: SearchEngine.Hit[] = [];
    pages: SearchEngine.Hit[] = [];
    constructor(init: { words?: string[] } = {}) { this.words = init.words ?? []; }
    get isEmpty(): boolean { return this.goTo === null && this.issues.length === 0 && this.pages.length === 0; }
  }
}
