/**
 * NSAttributedString / NSMutableAttributedString / NSParagraphStyle (Foundation, UIKit additions): styled text that
 * UILabel and UITextView render. Enough of the model for markdown renderers and rich labels: runs of text with
 * attributes, appended in order. Paragraph attributes apply from the first run of each paragraph, as in TextKit.
 *
 *   const s = new NSMutableAttributedString();
 *   s.append(new NSAttributedString('Heading\n', { font: 'title2.emphasized' }));
 *   s.append(new NSAttributedString('Body text with a ', { font: 'body' }));
 *   s.append(new NSAttributedString('link', { font: 'body', link: 'https://example.com' }));
 *   textView.attributedText = s;
 */
import type { CGRect, NSLineBreakMode } from './geometry.js';
import type { UIFont } from './font.js';
import type { UIImage } from './image.js';
import type { UIColor } from './color.js';

/** NSRange */
export interface NSRange { location: number; length: number }
/** NSMakeRange(location, length) / NSRange(location:length:) */
export const NSMakeRange = (location: number, length: number): NSRange => ({ location, length });

/** NSTextTab(textAlignment:location:) */
export class NSTextTab {
  constructor(readonly textAlignment: 'natural' | 'left' | 'center' | 'right' = 'natural', readonly location = 0) {}
}

/** NSTextAttachment: an inline image (a symbol tinted with withTintColor, a checkbox glyph) in attributed text. */
export class NSTextAttachment {
  /**
   * NSTextAttachment.bounds: the image's size, and its origin's y as the offset of its bottom from the baseline
   * (`CGRectMake(0, (font.capHeight - h) / 2, w, h)` centres it on the capitals). A zero size fits the line's font.
   */
  bounds: CGRect = { origin: { x: 0, y: 0 }, size: { width: 0, height: 0 } };
  /** The text a screen reader reads for the attachment (UIAccessibility on NSTextAttachment). */
  accessibilityLabel: string | null = null;
  /** NSTextAttachment() / NSTextAttachment(image:) */
  constructor(public image: UIImage | string | null = null) {}
}

/** The object replacement character an attachment occupies. */
export const NSAttachmentCharacter = '\uFFFC';

/** NSParagraphStyle (immutable in use: create a new one per style). */
export class NSParagraphStyle {
  alignment: 'natural' | 'left' | 'center' | 'right' | 'justified' = 'natural';
  firstLineHeadIndent = 0;
  headIndent = 0;
  paragraphSpacing = 0;
  paragraphSpacingBefore = 0;
  lineSpacing = 0;
  /** lineBreakMode: byWordWrapping (default) or byCharWrapping (breaks anywhere: code, long URLs); truncation modes clip. */
  lineBreakMode: NSLineBreakMode = 'byWordWrapping';
  /** tabStops: a tab at the head indent gives a hanging indent (list markers). */
  tabStops: NSTextTab[] = [];
  constructor(init: Partial<Omit<NSParagraphStyle, 'copy' | 'mutableCopy'>> = {}) { Object.assign(this, init); }
  copy() { return new NSParagraphStyle({ ...this, tabStops: [...this.tabStops] }); }
  mutableCopy() { return new NSMutableParagraphStyle({ ...this, tabStops: [...this.tabStops] }); }
}

/** NSMutableParagraphStyle (NSParagraphStyle is already settable here; the name keeps Swift code the same). */
export class NSMutableParagraphStyle extends NSParagraphStyle {}

/** NSAttributedString.Key → value. Fonts are text styles ('body', 'title2.emphasized'), 'system:17:semibold', 'monospaced:15' or a UIFont. */
export interface NSAttributes {
  font?: string | UIFont;
  foregroundColor?: string | UIColor;
  backgroundColor?: string | UIColor;
  /** NSTextAttachment (the run is the object replacement character). */
  attachment?: NSTextAttachment;
  kern?: number;
  baselineOffset?: number;
  link?: string;
  underlineStyle?: boolean;
  strikethroughStyle?: boolean;
  paragraphStyle?: NSParagraphStyle;
  /** accessibilityTextHeadingLevel: 1–6 marks the paragraph as a heading for assistive technology. */
  accessibilityTextHeadingLevel?: number;
}

export interface NSAttributedRun { text: string; attributes: NSAttributes }

export class NSAttributedString {
  protected _runs: NSAttributedRun[] = [];
  /**
   * NSAttributedString(string:attributes:), NSAttributedString(attachment:) as `new NSAttributedString({ attachment })`,
   * or NSAttributedString(attributedString:) as `new NSAttributedString(other)` (a copy; also for
   * NSMutableAttributedString).
   */
  constructor(string: string | { attachment: NSTextAttachment } | NSAttributedString = '', attributes: NSAttributes = {}) {
    if (string instanceof NSAttributedString) this._runs = string._runs.map((r) => ({ text: r.text, attributes: { ...r.attributes } }));
    else if (typeof string === 'object') this._runs.push({ text: NSAttachmentCharacter, attributes: { ...attributes, attachment: string.attachment } });
    else if (string) this._runs.push({ text: string, attributes: { ...attributes } });
  }
  /** attribute(_:at:effectiveRange:) */
  attribute<K extends keyof NSAttributes>(key: K, at: number): NSAttributes[K] | undefined { return this.attributes(at)[key]; }
  /** attributes(at:effectiveRange:) */
  attributes(at: number): NSAttributes {
    let i = 0;
    for (const r of this._runs) { if (at < i + r.text.length) return { ...r.attributes }; i += r.text.length; }
    return {};
  }
  /** attributedSubstring(from:) */
  attributedSubstring(range: NSRange): NSAttributedString {
    const out = new NSAttributedString();
    let i = 0;
    for (const r of this._runs) {
      const a = Math.max(range.location, i), b = Math.min(range.location + range.length, i + r.text.length);
      if (a < b) out._runs.push({ text: r.text.slice(a - i, b - i), attributes: { ...r.attributes } });
      i += r.text.length;
    }
    return out;
  }
  /** enumerateAttribute(_:in:) — calls back for each run with its value of the attribute. */
  enumerateAttribute<K extends keyof NSAttributes>(key: K, range: NSRange, block: (value: NSAttributes[K] | undefined, range: NSRange) => void) {
    let i = 0;
    for (const r of this._runs) {
      const a = Math.max(range.location, i), b = Math.min(range.location + range.length, i + r.text.length);
      if (a < b) block(r.attributes[key], { location: a, length: b - a });
      i += r.text.length;
    }
  }
  /** The plain characters. */
  get string() { return this._runs.map((r) => r.text).join(''); }
  get length() { return this.string.length; }
  /** The attributed runs in order (read-only view). */
  get runs(): readonly NSAttributedRun[] { return this._runs; }
  /**
   * Paragraphs (split at newlines), each with its runs and the paragraph-level attributes of its first run.
   * Used by renderers.
   */
  paragraphs(): { runs: NSAttributedRun[]; paragraphStyle: NSParagraphStyle | null; headingLevel: number | null }[] {
    const out: { runs: NSAttributedRun[]; paragraphStyle: NSParagraphStyle | null; headingLevel: number | null }[] = [];
    let current: NSAttributedRun[] = [];
    const flush = () => {
      const first = current.find((r) => r.text.length) ?? current[0];
      out.push({ runs: current, paragraphStyle: first?.attributes.paragraphStyle ?? null, headingLevel: first?.attributes.accessibilityTextHeadingLevel ?? null });
      current = [];
    };
    for (const run of this._runs) {
      const parts = run.text.split('\n');
      parts.forEach((part, i) => {
        if (part) current.push({ text: part, attributes: run.attributes });
        // An empty paragraph is still a line, in the font of its own newline.
        if (i < parts.length - 1) { if (!current.length) current.push({ text: '', attributes: run.attributes }); flush(); }
      });
    }
    if (current.length) flush();
    return out;
  }
}

export class NSMutableAttributedString extends NSAttributedString {
  append(other: NSAttributedString | string, attributes: NSAttributes = {}) {
    if (typeof other === 'string') { if (other) this._runs.push({ text: other, attributes: { ...attributes } }); return; }
    for (const r of other.runs) this._runs.push({ text: r.text, attributes: { ...r.attributes } });
  }
  /** addAttribute(_:value:range:) */
  addAttribute<K extends keyof NSAttributes>(key: K, value: NSAttributes[K], range?: NSRange) {
    for (const r of this.#runsIn(range ?? { location: 0, length: this.length })) r.attributes[key] = value;
  }
  /** addAttributes(_:range:) — the whole string when no range is given. */
  addAttributes(attributes: NSAttributes, range?: NSRange) {
    for (const r of this.#runsIn(range ?? { location: 0, length: this.length })) Object.assign(r.attributes, attributes);
  }
  /** setAttributes(_:range:) */
  setAttributes(attributes: NSAttributes, range: NSRange) { for (const r of this.#runsIn(range)) r.attributes = { ...attributes }; }
  /** removeAttribute(_:range:) */
  removeAttribute(key: keyof NSAttributes, range: NSRange) { for (const r of this.#runsIn(range)) delete r.attributes[key]; }
  /** replaceCharacters(in:with:) — a string keeps the attributes at the range's start. */
  replaceCharacters(range: NSRange, replacement: string | NSAttributedString) {
    const attrs = this.attributes(range.location);
    const inserted = typeof replacement === 'string' ? [{ text: replacement, attributes: attrs }] : replacement.runs.map((r) => ({ text: r.text, attributes: { ...r.attributes } }));
    this.#split(range.location); this.#split(range.location + range.length);
    let i = 0, start = -1, end = -1;
    this._runs.forEach((r, n) => {
      if (i === range.location && start < 0) start = n;
      if (i < range.location + range.length) end = n;
      i += r.text.length;
    });
    const at = start < 0 ? this._runs.length : start;
    const count = range.length ? end - at + 1 : 0;
    this._runs.splice(at, count, ...inserted.filter((r) => r.text));
  }
  /** insert(_:at:) */
  insert(string: NSAttributedString, at: number) { this.replaceCharacters({ location: at, length: 0 }, string); }
  /** deleteCharacters(in:) */
  deleteCharacters(range: NSRange) { this.replaceCharacters(range, ''); }

  /** Splits runs so `index` falls on a run boundary. */
  #split(index: number) {
    let i = 0;
    for (let n = 0; n < this._runs.length; n++) {
      const r = this._runs[n];
      if (index > i && index < i + r.text.length) {
        this._runs.splice(n, 1, { text: r.text.slice(0, index - i), attributes: { ...r.attributes } }, { text: r.text.slice(index - i), attributes: { ...r.attributes } });
        return;
      }
      i += r.text.length;
    }
  }
  /** The runs covering a range, split at its edges. */
  #runsIn(range: NSRange): NSAttributedRun[] {
    this.#split(range.location); this.#split(range.location + range.length);
    const out: NSAttributedRun[] = [];
    let i = 0;
    for (const r of this._runs) {
      if (i >= range.location && i + r.text.length <= range.location + range.length && r.text.length) out.push(r);
      i += r.text.length;
    }
    return out;
  }
}
