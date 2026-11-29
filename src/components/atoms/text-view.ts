/**
 * <ui-text-view> — UITextView (UITextView.h): multi-line text, editable or read-only.
 *
 * text / attributedText (NSAttributedString) · font (text style or 'system:17') · textColor · textAlignment ·
 * isEditable · isSelectable · isScrollEnabled (false: grows with its content, for use in cells) ·
 * textContainerInset · dataDetectorTypes are implied for `link` attributes only.
 * Editing works on plain text (as the design's markdown editor does). Read-only views render attributedText:
 * paragraphs with their paragraph styles, runs with fonts, colours, backgrounds and links.
 *
 * delegate: textViewDidBeginEditing / textViewDidChange / textViewDidEndEditing (textView) and
 * primaryActionFor(textView, textItem, defaultAction) for link taps (return null to do nothing).
 */
import { html, css, nothing, type PropertyValues } from 'lit';
import { UIView, define } from '../../foundation/view.js';
import { cssColor, type UIColor } from '../../foundation/color.js';
import { UIAction } from '../../foundation/menu.js';
import type { NSAttributedString, NSAttributes } from '../../foundation/attributed-string.js';
import { fontDeclarations } from '../shared.js';
import type { UIFont } from '../../foundation/font.js';

/** UITextItem: what was tapped. */
export interface UITextItem { link: string | null; text: string }

export interface UITextViewDelegate {
  textViewDidBeginEditing?(textView: UITextView): void;
  textViewDidChange?(textView: UITextView): void;
  textViewDidEndEditing?(textView: UITextView): void;
  /** textView(_:primaryActionFor:defaultAction:) — the action for a tapped link; null cancels it. */
  primaryActionFor?(textView: UITextView, textItem: UITextItem, defaultAction: UIAction): UIAction | null;
}

export class UITextView extends UIView {
  static override properties = {
    ...UIView.properties,
    text: {},
    attributedText: { attribute: false },
    font: {},
    textColor: { attribute: 'text-color' },
    textAlignment: { attribute: 'text-alignment' },
    isEditable: { type: Boolean, attribute: 'editable', converter: { fromAttribute: (v: string | null) => v !== 'false' } },
    isSelectable: { type: Boolean, attribute: 'selectable', converter: { fromAttribute: (v: string | null) => v !== 'false' } },
    isScrollEnabled: { type: Boolean, attribute: 'scroll-enabled', converter: { fromAttribute: (v: string | null) => v !== 'false' } },
    textContainerInset: { attribute: false },
    autocapitalizationType: { attribute: 'autocapitalization-type' },
  };
  text = '';
  attributedText: NSAttributedString | null = null;
  font: string | UIFont | null = null;
  textColor: string | UIColor | null = null;
  textAlignment: 'natural' | 'left' | 'center' | 'right' | 'justified' = 'natural';
  isEditable = true;
  isSelectable = true;
  isScrollEnabled = true;
  /** UITextView.textContainerInset (default 8 pt top and bottom, 0 sides; lineFragmentPadding adds 5 pt). */
  textContainerInset = { top: 8, left: 0, bottom: 8, right: 0 };
  autocapitalizationType: 'none' | 'words' | 'sentences' | 'allCharacters' = 'sentences';
  delegate: UITextViewDelegate | null = null;

  static override styles = [UIView.baseStyles, css`
    :host { display: block; position: relative; min-height: 0; }
    :host([scroll-enabled=false]) { overflow: visible; }
    textarea, .text { box-sizing: border-box; width: 100%; margin: 0; border: 0; outline: none; background: transparent; resize: none;
      color: inherit; font: inherit; letter-spacing: inherit; overflow-wrap: anywhere; }
    textarea { display: block; height: 100%; caret-color: var(--ui-tint); }
    .text { white-space: pre-wrap; }
    .text.unselectable { user-select: none; -webkit-user-select: none; }
    .p { margin: 0; min-height: 1lh; }
    a { color: var(--ui-tint); text-decoration: none; cursor: pointer; }
  `];

  /** UITextView.isFirstResponder */
  override get isFirstResponder() { return this.shadowRoot?.activeElement?.tagName === 'TEXTAREA'; }
  override get canBecomeFirstResponder() { return true; }
  override becomeFirstResponder() { (this.renderRoot.querySelector('textarea') as HTMLTextAreaElement | null)?.focus(); return true; }
  override resignFirstResponder() { (this.renderRoot.querySelector('textarea') as HTMLTextAreaElement | null)?.blur(); return true; }

  private autoSize() {
    if (this.isScrollEnabled) return;
    const ta = this.renderRoot.querySelector('textarea') as HTMLTextAreaElement | null;
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = `${ta.scrollHeight}px`;
  }

  protected override updated(changed: PropertyValues) {
    super.updated(changed);
    this.autoSize();
  }

  private onLink(e: Event, item: UITextItem) {
    e.preventDefault();
    const fallback = new UIAction({ title: 'Open Link', handler: () => { if (item.link) window.open(item.link, '_blank', 'noopener'); } });
    const action = this.delegate?.primaryActionFor ? this.delegate.primaryActionFor(this, item, fallback) : fallback;
    action?.handler?.(action);
  }

  private runStyle(a: NSAttributes): string {
    return [
      a.font ? fontDeclarations(a.font) : '',
      a.foregroundColor ? `color:${cssColor(a.foregroundColor)}` : '',
      a.backgroundColor ? `background:${cssColor(a.backgroundColor)};border-radius:3px` : '',
      a.underlineStyle || a.strikethroughStyle ? `text-decoration:${[a.underlineStyle ? 'underline' : '', a.strikethroughStyle ? 'line-through' : ''].join(' ')}` : '',
    ].filter(Boolean).join(';');
  }

  private renderAttributed(s: NSAttributedString) {
    return s.paragraphs().map((p) => {
      const ps = p.paragraphStyle;
      const style = ps ? [
        `text-indent:${ps.firstLineHeadIndent - ps.headIndent}px`, `padding-inline-start:${ps.headIndent}px`,
        `margin-top:${ps.paragraphSpacingBefore}px`, `margin-bottom:${ps.paragraphSpacing}px`,
        ps.lineSpacing ? `line-height:calc(1lh + ${ps.lineSpacing}px)` : '',
        ps.alignment !== 'natural' ? `text-align:${ps.alignment === 'justified' ? 'justify' : ps.alignment}` : '',
      ].filter(Boolean).join(';') : '';
      const runs = p.runs.map((r) => r.attributes.link
        ? html`<a href=${r.attributes.link} style=${this.runStyle(r.attributes)} @click=${(e: Event) => this.onLink(e, { link: r.attributes.link!, text: r.text })}>${r.text}</a>`
        : html`<span style=${this.runStyle(r.attributes)}>${r.text}</span>`);
      return p.headingLevel
        ? html`<div class="p" role="heading" aria-level=${p.headingLevel} style=${style}>${runs}</div>`
        : html`<div class="p" style=${style}>${runs}</div>`;
    });
  }

  protected override render() {
    const inset = this.textContainerInset;
    // lineFragmentPadding (5 pt) on both sides, as UITextView lays out text.
    const padding = `padding:${inset.top}px ${inset.right + 5}px ${inset.bottom}px ${inset.left + 5}px`;
    const base = `${fontDeclarations(this.font)};color:${cssColor(this.textColor, 'var(--ui-color-label)')};${this.textAlignment !== 'natural' ? `text-align:${this.textAlignment}` : ''}`;
    if (this.isEditable) {
      return html`<textarea part="text" style="${base};${padding}" .value=${this.text} autocapitalize=${this.autocapitalizationType === 'allCharacters' ? 'characters' : this.autocapitalizationType}
        @focus=${() => this.delegate?.textViewDidBeginEditing?.(this)}
        @blur=${() => this.delegate?.textViewDidEndEditing?.(this)}
        @input=${(e: Event) => { this.text = (e.target as HTMLTextAreaElement).value; this.autoSize(); this.delegate?.textViewDidChange?.(this); }}></textarea>`;
    }
    return html`<div class="text ${this.isSelectable ? '' : 'unselectable'}" part="text" style="${base};${padding}">${this.attributedText ? this.renderAttributed(this.attributedText) : this.text || nothing}</div>`;
  }
}
define('ui-text-view', UITextView);
declare global { interface HTMLElementTagNameMap { 'ui-text-view': UITextView } }
