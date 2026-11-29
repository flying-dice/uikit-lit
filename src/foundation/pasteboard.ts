/**
 * UIPasteboard (UIPasteboard.h): `UIPasteboard.general.string = …`. Writes go to the system clipboard (asynchronously,
 * where the browser allows it); reads return what this page last wrote, since reading the system clipboard needs a
 * user-granted, asynchronous permission on the web.
 */
export class UIPasteboard {
  static readonly general = new UIPasteboard();
  #items: string[] = [];

  /** UIPasteboard.string */
  get string(): string | null { return this.#items[0] ?? null; }
  set string(value: string | null) { this.strings = value === null ? [] : [value]; }
  /** UIPasteboard.strings */
  get strings(): string[] { return [...this.#items]; }
  set strings(values: string[]) {
    this.#items = [...values];
    if (values.length && typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(values.join('\n')).catch(() => { /* no clipboard permission: keep the in-page copy */ });
    }
  }
  /** UIPasteboard.url */
  get url(): string | null { return this.string; }
  set url(value: string | null) { this.string = value; }
  /** UIPasteboard.hasStrings */
  get hasStrings() { return this.#items.length > 0; }
}
