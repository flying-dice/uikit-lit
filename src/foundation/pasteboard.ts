/**
 * UIPasteboard (UIPasteboard.h): the general pasteboard, backed by the async Clipboard API.
 *
 *   UIPasteboard.general.string = 'MOB-4';
 *
 * Setting writes to the system clipboard (navigator.clipboard.writeText); the browser may refuse without a user
 * gesture, in which case the strings stay on this pasteboard only. Reading returns what was last set here, since
 * reading the system clipboard is asynchronous and permission-gated on the web.
 */
export class UIPasteboard {
  /** UIPasteboard.general */
  static readonly general = new UIPasteboard();
  #items: string[] = [];
  #changeCount = 0;

  /** UIPasteboard.string */
  get string(): string | null { return this.#items[0] ?? null; }
  set string(value: string | null) { this.strings = value === null ? [] : [value]; }
  /** UIPasteboard.strings */
  get strings(): string[] { return [...this.#items]; }
  set strings(values: string[]) {
    this.#items = [...values];
    this.#changeCount += 1;
    if (values.length && typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(values.join('\n')).catch(() => { /* not allowed without a gesture: kept on this pasteboard */ });
    }
  }
  /** UIPasteboard.url */
  get url(): string | null { return this.string; }
  set url(value: string | null) { this.string = value; }
  /** UIPasteboard.hasStrings */
  get hasStrings(): boolean { return this.#items.length > 0; }
  /** UIPasteboard.changeCount */
  get changeCount(): number { return this.#changeCount; }
}
