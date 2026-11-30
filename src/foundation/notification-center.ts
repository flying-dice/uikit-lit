/**
 * NotificationCenter / NSNotification (Foundation, NSNotification.h): named notifications broadcast to observers.
 *
 *   static readonly didChangeNotification = NSNotification.Name('Store.didChange');
 *   NotificationCenter.default.addObserver(this, { selector: this.storeDidChange, name: Store.didChangeNotification, object: store });
 *   NotificationCenter.default.post({ name: Store.didChangeNotification, object: this, userInfo: { change } });
 *
 * - Selector observers are held weakly, as Foundation does since iOS 9: once the observer is garbage-collected it
 *   stops receiving. The selector runs with the observer as `this` (an Objective-C message send), so pass a method.
 * - Block observers, addObserver({ forName, object, queue }, block), return a token. The center keeps them until
 *   removeObserver(token), as in Foundation.
 * - post(…) delivers synchronously on the posting thread, in registration order.
 * - A null `name` or `object` matches every name or sender.
 */

/** NSNotification.Name (Notification.Name in Swift): a notification's string identifier. */
export type NSNotificationName = string;

/** NSNotification (Notification in Swift; the global `Notification` is the DOM's Web Notifications API). */
export class NSNotification {
  constructor(readonly name: NSNotificationName, readonly object: unknown = null, readonly userInfo: Readonly<Record<string, unknown>> | null = null) {}
  /** Notification.Name(_:) */
  static Name(rawValue: string): NSNotificationName { return rawValue; }
}

interface Observation {
  name: NSNotificationName | null;
  object: unknown;
  deliver(notification: NSNotification): boolean;
  /** The selector form's observer, for removeObserver(observer). */
  observer: WeakRef<object> | null;
}

/** The token addObserver(forName:object:queue:using:) returns (NSObjectProtocol in Swift). */
export interface NSNotificationObserverToken { readonly name: NSNotificationName | null }

export class NotificationCenter {
  /** NotificationCenter.default */
  static readonly default = new NotificationCenter();

  #observations: Observation[] = [];
  #tokens = new WeakMap<NSNotificationObserverToken, Observation>();

  /** addObserver(_:selector:name:object:) — `selector` is called with the observer as `this`. */
  addObserver<O extends object>(observer: O, options: { selector: (this: O, notification: NSNotification) => void; name: NSNotificationName | null; object?: unknown }): void;
  /** addObserver(forName:object:queue:using:) — returns a token for removeObserver(_:). `queue` is accepted for parity; delivery is synchronous. */
  addObserver(options: { forName: NSNotificationName | null; object?: unknown; queue?: null }, block: (notification: NSNotification) => void): NSNotificationObserverToken;
  addObserver(a: object, b: unknown): NSNotificationObserverToken | void {
    if (typeof b === 'function') {
      const options = a as { forName: NSNotificationName | null; object?: unknown };
      const block = b as (notification: NSNotification) => void;
      const token: NSNotificationObserverToken = { name: options.forName };
      const observation: Observation = { name: options.forName, object: options.object ?? null, observer: null, deliver: (n) => { block(n); return true; } };
      this.#observations.push(observation);
      this.#tokens.set(token, observation);
      return token;
    }
    const options = b as { selector: (this: object, notification: NSNotification) => void; name: NSNotificationName | null; object?: unknown };
    const ref = new WeakRef(a);
    const selector = options.selector;
    this.#observations.push({
      name: options.name, object: options.object ?? null, observer: ref,
      deliver: (n) => { const target = ref.deref(); if (!target) return false; selector.call(target, n); return true; },
    });
  }

  /** removeObserver(_:) / removeObserver(_:name:object:) — an observer object, or a token from the block form. */
  removeObserver(observer: object, options: { name?: NSNotificationName | null; object?: unknown } = {}) {
    const token = this.#tokens.get(observer as NSNotificationObserverToken);
    this.#observations = this.#observations.filter((o) => {
      const mine = token ? o === token : o.observer?.deref() === observer;
      if (!mine) return true;
      if (options.name != null && o.name !== options.name) return true;
      if (options.object != null && o.object !== options.object) return true;
      return false;
    });
  }

  /** post(name:object:userInfo:) */
  post(options: { name: NSNotificationName; object?: unknown; userInfo?: Record<string, unknown> | null }): void;
  /** post(_:) */
  post(notification: NSNotification): void;
  post(arg: NSNotification | { name: NSNotificationName; object?: unknown; userInfo?: Record<string, unknown> | null }) {
    const n = arg instanceof NSNotification ? arg : new NSNotification(arg.name, arg.object ?? null, arg.userInfo ?? null);
    let collected = false;
    for (const o of [...this.#observations]) {
      if (o.name !== null && o.name !== n.name) continue;
      if (o.object !== null && o.object !== n.object) continue;
      if (!o.deliver(n)) collected = true;
    }
    // Drop observers that have been garbage-collected.
    if (collected) this.#observations = this.#observations.filter((o) => !o.observer || o.observer.deref());
  }
}

/** UIResponder's keyboard notification names. userInfo carries `UIResponder.keyboardFrameEndUserInfoKey` as a CGRect. */
export const UIResponder = {
  keyboardWillShowNotification: NSNotification.Name('UIKeyboardWillShowNotification'),
  keyboardDidShowNotification: NSNotification.Name('UIKeyboardDidShowNotification'),
  keyboardWillHideNotification: NSNotification.Name('UIKeyboardWillHideNotification'),
  keyboardDidHideNotification: NSNotification.Name('UIKeyboardDidHideNotification'),
  keyboardFrameEndUserInfoKey: 'UIKeyboardFrameEndUserInfoKey',
} as const;
