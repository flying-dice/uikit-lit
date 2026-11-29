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
import type { UIFont } from './font.js';
import type { UIColor } from './color.js';

/** NSParagraphStyle (immutable in use: create a new one per style). */
export class NSParagraphStyle {
  alignment: 'natural' | 'left' | 'center' | 'right' | 'justified' = 'natural';
  firstLineHeadIndent = 0;
  headIndent = 0;
  paragraphSpacing = 0;
  paragraphSpacingBefore = 0;
  lineSpacing = 0;
  constructor(init: Partial<Omit<NSParagraphStyle, 'copy'>> = {}) { Object.assign(this, init); }
  copy() { return new NSParagraphStyle({ ...this }); }
}

/** NSAttributedString.Key → value. Fonts are text styles ('body', 'title2.emphasized'), 'system:17:semibold', 'monospaced:15' or a UIFont. */
export interface NSAttributes {
  font?: string | UIFont;
  foregroundColor?: string | UIColor;
  backgroundColor?: string | UIColor;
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
  constructor(string = '', attributes: NSAttributes = {}) {
    if (string) this._runs.push({ text: string, attributes: { ...attributes } });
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
        if (i < parts.length - 1) flush();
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
  /** addAttributes(_:range:) over the whole string (ranged edits aren't modelled). */
  addAttributes(attributes: NSAttributes) { for (const r of this._runs) Object.assign(r.attributes, attributes); }
}
