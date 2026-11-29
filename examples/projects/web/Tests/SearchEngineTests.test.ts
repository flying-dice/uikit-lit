import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Calendar, UIFont } from 'uikit-lit';
import { Store } from '../Sources/Store/Store.js';
import { SeedData } from '../Sources/Store/SeedData.js';
import { SearchEngine } from '../Sources/Store/SearchEngine.js';
import { RecentSearches } from '../Sources/Shared/RecentSearches.js';

/** §4.16 matching and ranking against the seed data. */
const now = Calendar.current.date({ year: 2026, month: 11, day: 29, hour: 10 })!;

/** setUp(): a seeded store and the result helpers. */
function setUp() {
  const store = new Store({ document: SeedData.document(now) });
  const issueKeys = (results: SearchEngine.Results) => results.issues.flatMap((hit) => store.issue(hit.id) ?? []).map((i) => store.key(i));
  const pageTitles = (results: SearchEngine.Results) => results.pages.flatMap((hit) => store.page(hit.id)?.title ?? []);
  return { store, issueKeys, pageTitles };
}

test('offline finds titles first, then bodies', () => {
  const { store, issueKeys, pageTitles } = setUp();
  const results = SearchEngine.search('offline', { in: store });
  assert.deepEqual(issueKeys(results), ['MOB-4', 'MOB-8']);
  assert.deepEqual(results.issues.map((h) => h.tier), ['titlePrefix', 'body']);
  assert.deepEqual(pageTitles(results), ['Offline Maps', 'Release Plan']);
  assert.equal(results.issues[0].snippet, null, 'title matches show the normal secondary text');
  const snippet = results.issues[1].snippet;
  assert.ok(snippet);
  assert.ok(snippet.includes('offline'));
  assert.ok(snippet.startsWith('…'));
  assert.ok([...snippet].length < 60, 'about 40 characters of context');
});

test('every word must appear', () => {
  const { store, issueKeys } = setUp();
  assert.deepEqual(issueKeys(SearchEngine.search('offline elevation', { in: store })), ['MOB-8']);
  assert.ok(SearchEngine.search('offline nonsense', { in: store }).isEmpty);
  assert.deepEqual(issueKeys(SearchEngine.search('voiceover KM', { in: store })), ['MOB-5']);
});

test('matching ignores case and diacritics', () => {
  const { store, pageTitles } = setUp();
  store.createPage({ in: store.activeProjects[0].id, parentID: null, title: 'Café Stops', undoManager: null, now });
  assert.deepEqual(pageTitles(SearchEngine.search('cafe', { in: store })), ['Café Stops']);
  assert.deepEqual(pageTitles(SearchEngine.search('CAFÉ stops', { in: store })), ['Café Stops']);
});

test('exact key is Go To and ranks first', () => {
  const { store, issueKeys, pageTitles } = setUp();
  const results = SearchEngine.search('mob-4', { in: store });
  const goTo = results.goTo ? store.issue(results.goTo) : null;
  assert.equal(goTo ? store.key(goTo) : null, 'MOB-4');
  assert.equal(issueKeys(results)[0], 'MOB-4');
  assert.equal(results.issues[0]?.tier, 'exactKey');
  assert.deepEqual(new Set(pageTitles(results)), new Set(['Offline Maps', 'Release Plan']), 'pages mentioning MOB-4 in their body');
  assert.equal(SearchEngine.search('mob-99', { in: store }).goTo, null);
});

test('label matches rank above bodies and ties go to the most recent', () => {
  const { store, issueKeys, pageTitles } = setUp();
  const results = SearchEngine.search('accessibility', { in: store });
  assert.deepEqual(issueKeys(results), ['MOB-5', 'MOB-8', 'MOB-7'], 'label tier, then updatedAt descending');
  assert.ok(results.issues.every((h) => h.tier === 'label'));
  assert.deepEqual(new Set(pageTitles(results)), new Set(['Release Plan', 'Weekly Sync']));
});

test('title contains ranks below title prefix', () => {
  const { store, issueKeys } = setUp();
  const results = SearchEngine.search('trail', { in: store });
  const tiers = new Map(results.issues.flatMap((hit) => {
    const issue = store.issue(hit.id);
    return issue ? [[store.key(issue), hit.tier] as const] : [];
  }));
  assert.equal(tiers.get('MOB-1'), 'titlePrefix');
  assert.equal(tiers.get('MOB-7'), 'titleContains');
  assert.equal(issueKeys(results)[0], 'MOB-1');
});

test('archived projects are left out', () => {
  const { store } = setUp();
  store.archiveProject(store.activeProjects[0].id, { undoManager: null });
  const results = SearchEngine.search('offline', { in: store });
  assert.equal(results.issues.length, 0);
  assert.equal(results.pages.length, 0);
});

test('highlight bolds every occurrence', () => {
  const font = UIFont.preferredFont('body');
  const text = SearchEngine.highlighted('Offline maps work offline', { words: ['offline'], font });
  let boldRuns = 0;
  text.enumerateAttribute('font', { location: 0, length: text.length }, (value) => {
    if (value instanceof UIFont && value.fontDescriptor.symbolicTraits.includes('traitBold')) boldRuns += 1;
  });
  assert.equal(boldRuns, 2);
});

test('recent searches deduplicate and cap at eight', () => {
  // The device's UserDefaults: an in-memory localStorage.
  const items = new Map<string, string>();
  const storage = {
    get length() { return items.size; }, clear() { items.clear(); }, key(i: number) { return [...items.keys()][i] ?? null; },
    getItem(k: string) { return items.get(k) ?? null; }, setItem(k: string, v: string) { items.set(k, String(v)); }, removeItem(k: string) { items.delete(k); },
  } as Storage;
  (globalThis as { localStorage?: Storage }).localStorage = storage;
  try {
    RecentSearches.clear();
    for (const query of ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'TWO']) {
      RecentSearches.add(query);
    }
    assert.equal(RecentSearches.all.length, 8);
    assert.equal(RecentSearches.all[0], 'TWO');
    assert.equal(RecentSearches.all.filter((q) => q.toLowerCase() === 'two').length, 1);
    RecentSearches.clear();
  } finally {
    delete (globalThis as { localStorage?: Storage }).localStorage;
  }
});
