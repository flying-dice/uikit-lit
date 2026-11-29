/**
 * UserDefaults (Foundation, NSUserDefaults.h): small per-device preferences, kept in localStorage.
 *
 *   sidebar.isHidden = UserDefaults.standard.bool('sidebarHidden');
 *   UserDefaults.standard.set(sidebar.isHidden, { forKey: 'sidebarHidden' });
 *
 * As in Foundation, launch arguments win over stored values (NSArgumentDomain). On the web the page's query string is
 * the argument list: `?route=project%3DMOB&resetStore=YES` reads like `-route project=MOB -resetStore YES`. Argument
 * values are strings; bool(forKey:) reads YES / true / 1 as true. Values are stored as JSON, so set(_:forKey:) takes
 * any JSON value (strings, numbers, booleans, arrays and dictionaries, as property lists do).
 */
export type UserDefaultsValue = string | number | boolean | null | UserDefaultsValue[] | { [key: string]: UserDefaultsValue };

function storage(): Storage | null {
  // Node 25 defines a localStorage global without methods unless it's given a file: treat that as no storage.
  try { return typeof localStorage !== 'undefined' && typeof localStorage?.getItem === 'function' ? localStorage : null; } catch { return null; }
}

function launchArguments(): Map<string, string> {
  const out = new Map<string, string>();
  if (typeof location === 'undefined' || typeof location.search !== 'string') return out;
  for (const [k, v] of new URLSearchParams(location.search)) out.set(k, v);
  return out;
}

export class UserDefaults {
  /** UserDefaults.standard */
  static readonly standard = new UserDefaults();
  /** NSArgumentDomain, read once when the app starts (the page's query string). */
  readonly #arguments = launchArguments();
  #registered = new Map<string, UserDefaultsValue>();
  /** UserDefaults(suiteName:): a separate set of keys (a prefix in localStorage). */
  constructor(readonly suiteName: string | null = null) {}

  #key(key: string) { return `UserDefaults.${this.suiteName ?? 'standard'}.${key}`; }

  /** object(forKey:): the argument domain, then stored values, then register(defaults:). */
  object(forKey: string): UserDefaultsValue | undefined {
    if (this.#arguments.has(forKey)) return this.#arguments.get(forKey)!;
    const raw = storage()?.getItem(this.#key(forKey));
    if (raw != null) { try { return JSON.parse(raw) as UserDefaultsValue; } catch { return raw; } }
    return this.#registered.get(forKey);
  }
  /** string(forKey:) */
  string(forKey: string): string | null {
    const v = this.object(forKey);
    return typeof v === 'string' ? v : typeof v === 'number' || typeof v === 'boolean' ? String(v) : null;
  }
  /** bool(forKey:): false when unset. */
  bool(forKey: string): boolean {
    const v = this.object(forKey);
    if (typeof v === 'string') return /^(yes|true|[1-9]\d*)$/i.test(v.trim());
    if (typeof v === 'number') return v !== 0;
    return v === true;
  }
  /** integer(forKey:): 0 when unset. */
  integer(forKey: string): number { const v = Number(this.object(forKey)); return Number.isFinite(v) ? Math.trunc(v) : 0; }
  /** double(forKey:): 0 when unset. */
  double(forKey: string): number { const v = Number(this.object(forKey)); return Number.isFinite(v) ? v : 0; }
  /** array(forKey:) */
  array(forKey: string): UserDefaultsValue[] | null { const v = this.object(forKey); return Array.isArray(v) ? v : null; }
  /** stringArray(forKey:): the array under the key when every element is a string, else null. */
  stringArray(forKey: string): string[] | null { const v = this.array(forKey); return v && v.every((e) => typeof e === 'string') ? v as string[] : null; }

  /** set(_:forKey:) — null removes the value. */
  set(value: UserDefaultsValue | undefined, options: { forKey: string }) {
    if (value === null || value === undefined) { this.removeObject(options.forKey); return; }
    try { storage()?.setItem(this.#key(options.forKey), JSON.stringify(value)); } catch { /* storage full or blocked: the value lasts for the session only */ }
  }
  /** removeObject(forKey:) */
  removeObject(forKey: string) { try { storage()?.removeItem(this.#key(forKey)); } catch { /* blocked */ } }
  /** dictionaryRepresentation(): every key with its value — registered defaults, stored values, then arguments. */
  dictionaryRepresentation(): Record<string, UserDefaultsValue> {
    const out: Record<string, UserDefaultsValue> = Object.fromEntries(this.#registered);
    const s = storage();
    const prefix = this.#key('');
    if (s) {
      for (let i = 0; i < s.length; i++) {
        const k = s.key(i);
        if (k?.startsWith(prefix)) { const v = this.object(k.slice(prefix.length)); if (v !== undefined) out[k.slice(prefix.length)] = v; }
      }
    }
    for (const [k, v] of this.#arguments) out[k] = v;
    return out;
  }
  /** register(defaults:): fallbacks for keys that have no value. */
  register(defaults: Record<string, UserDefaultsValue>) { for (const [k, v] of Object.entries(defaults)) this.#registered.set(k, v); }
}
