/**
 * NSUserActivity (NSUserActivity.h) and scene state restoration. An activity captures what the user was doing
 * (`activityType`, `userInfo`); a scene's `stateRestorationActivity` is saved when the scene backgrounds and handed back
 * to `scene(_:willConnectTo:options:)` on the next launch. The web twin persists activities to localStorage, and can
 * carry one in the URL (`?activity=…`) for handoff and deep links.
 *
 *   const activity = new NSUserActivity('com.example.viewing-project');
 *   activity.title = 'Mobile App';
 *   activity.userInfo = { id: 'MOB' };
 *   activity.becomeCurrent();
 *   store.save('main', activity);                 // ... later
 *   const restored = store.restore('main');       // restored?.userInfo.id === 'MOB'
 */
export type NSUserActivityInfo = { [key: string]: unknown };

export interface NSUserActivityDelegate {
  /** userActivityWillSave(_:): refresh userInfo before it is persisted. */
  userActivityWillSave?(activity: NSUserActivity): void;
}

export class NSUserActivity {
  title: string | null = null;
  userInfo: NSUserActivityInfo = {};
  /** targetContentIdentifier: which content the activity points at (used to pick a scene). */
  targetContentIdentifier: string | null = null;
  webpageURL: string | null = null;
  requiredUserInfoKeys: string[] | null = null;
  needsSave = false;
  delegate: NSUserActivityDelegate | null = null;
  #current = false;
  #valid = true;
  static #currentActivity: NSUserActivity | null = null;

  constructor(readonly activityType: string) {}

  /** NSUserActivity.current-ish: the activity most recently made current (UIKit tracks this per responder). */
  static get current(): NSUserActivity | null { return NSUserActivity.#currentActivity; }
  get isCurrent() { return this.#current; }
  get isValid() { return this.#valid; }

  /** addUserInfoEntries(from:) */
  addUserInfoEntries(entries: NSUserActivityInfo) { this.userInfo = { ...this.userInfo, ...entries }; }
  becomeCurrent() {
    if (!this.#valid) return;
    if (NSUserActivity.#currentActivity && NSUserActivity.#currentActivity !== this) NSUserActivity.#currentActivity.#current = false;
    NSUserActivity.#currentActivity = this;
    this.#current = true;
  }
  resignCurrent() {
    this.#current = false;
    if (NSUserActivity.#currentActivity === this) NSUserActivity.#currentActivity = null;
  }
  invalidate() { this.resignCurrent(); this.#valid = false; }

  /** Property-list form: what is persisted. Calls userActivityWillSave when needsSave is set. */
  encode(): string {
    if (this.needsSave) { this.delegate?.userActivityWillSave?.(this); this.needsSave = false; }
    return JSON.stringify({ activityType: this.activityType, title: this.title, userInfo: this.userInfo, targetContentIdentifier: this.targetContentIdentifier, webpageURL: this.webpageURL, requiredUserInfoKeys: this.requiredUserInfoKeys });
  }
  static decode(json: string): NSUserActivity | null {
    try {
      const o = JSON.parse(json);
      if (!o || typeof o.activityType !== 'string') return null;
      const a = new NSUserActivity(o.activityType);
      a.title = o.title ?? null; a.userInfo = o.userInfo ?? {}; a.targetContentIdentifier = o.targetContentIdentifier ?? null;
      a.webpageURL = o.webpageURL ?? null; a.requiredUserInfoKeys = o.requiredUserInfoKeys ?? null;
      return a;
    } catch { return null; }
  }
  /** The activity as a query item for a deep link: `?activity=<encoded>`. */
  urlQuery(): string { return `activity=${encodeURIComponent(this.encode())}`; }
  static fromURL(search: string): NSUserActivity | null {
    const v = new URLSearchParams(search).get('activity');
    return v ? NSUserActivity.decode(v) : null;
  }
}

function defaultStorage(): Storage | null {
  try { return typeof localStorage !== 'undefined' && typeof localStorage?.getItem === 'function' ? localStorage : null; } catch { return null; }
}

/** Persistent store for restoration activities, one per key (a scene session's persistentIdentifier). */
export class UIStateRestorationStore {
  #memory = new Map<string, string>();
  constructor(readonly storage: Storage | null = defaultStorage(), readonly prefix = 'UIStateRestoration.') {}
  save(key: string, activity: NSUserActivity | null) {
    if (!activity) { this.remove(key); return; }
    const v = activity.encode();
    this.#memory.set(key, v);
    try { this.storage?.setItem(this.prefix + key, v); } catch { /* kept in memory */ }
  }
  restore(key: string): NSUserActivity | null {
    let raw: string | null = null;
    try { raw = this.storage?.getItem(this.prefix + key) ?? null; } catch { /* fall through */ }
    raw ??= this.#memory.get(key) ?? null;
    return raw ? NSUserActivity.decode(raw) : null;
  }
  remove(key: string) { this.#memory.delete(key); try { this.storage?.removeItem(this.prefix + key); } catch { /* ignore */ } }
  keys(): string[] {
    const out = new Set(this.#memory.keys());
    try { if (this.storage) for (let i = 0; i < this.storage.length; i++) { const k = this.storage.key(i); if (k?.startsWith(this.prefix)) out.add(k.slice(this.prefix.length)); } } catch { /* ignore */ }
    return [...out];
  }
}
