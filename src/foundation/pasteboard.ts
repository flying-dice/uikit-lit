/**
 * UIPasteboard (UIPasteboard.h): the general pasteboard, backed by the async Clipboard API.
 *
 *   UIPasteboard.general.string = 'MOB-4';
 *
 * Setting writes to the system clipboard (navigator.clipboard.writeText); the browser may refuse without a user
 * gesture, in which case the string stays on this pasteboard only. Reading returns the last string set here, since
 * reading the system clipboard is asynchronous and permission-gated on the web.
 */
export class UIPasteboard {
  /** UIPasteboard.general */
  static readonly general = new UIPasteboard();
  #string: string | null = null;
  #changeCount = 0;

  /** UIPasteboard.string */
  get string(): string | null { return this.#string; }
  set string(value: string | null) {
    this.#string = value;
    this.#changeCount += 1;
    if (value !== null && typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(value).catch(() => { /* not allowed without a gesture: kept on this pasteboard */ });
    }
  }
  /** UIPasteboard.hasStrings */
  get hasStrings(): boolean { return this.#string !== null; }
  /** UIPasteboard.changeCount */
  get changeCount(): number { return this.#changeCount; }
}
