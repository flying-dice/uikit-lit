/**
 * <ui-text-field> — UITextField (UITextField.h) + UITextInputTraits
 *
 * borderStyle: none | line | bezel | roundedRect; clearButtonMode / leftViewMode /
 * rightViewMode: never | whileEditing | unlessEditing | always; slots "left-view" and
 * "right-view". Fires editingDidBegin, editingChanged, editingDidEnd, editingDidEndOnExit,
 * primaryActionTriggered (return key).
 */
import { html, css, nothing, type PropertyValues } from 'lit';
import { UIControl } from '../../foundation/control.js';
import { define } from '../../foundation/view.js';
import { cssColor, type UIColor } from '../../foundation/color.js';
import { textAlignCSS, type NSTextAlignment } from '../../foundation/geometry.js';
import { fontDeclarations } from '../shared.js';
import { UIFont } from '../../foundation/font.js';
import type { NSRange } from '../../foundation/attributed-string.js';
import '../../foundation/shape.js';
import './image-view.js';

export type UITextBorderStyle = 'none' | 'line' | 'bezel' | 'roundedRect';
export type UITextFieldViewMode = 'never' | 'whileEditing' | 'unlessEditing' | 'always';
export type UIKeyboardType = 'default' | 'asciiCapable' | 'numbersAndPunctuation' | 'URL' | 'numberPad' | 'phonePad' | 'namePhonePad' | 'emailAddress' | 'decimalPad' | 'twitter' | 'webSearch' | 'asciiCapableNumberPad';
export type UIReturnKeyType = 'default' | 'go' | 'google' | 'join' | 'next' | 'route' | 'search' | 'send' | 'yahoo' | 'done' | 'emergencyCall' | 'continue';
export type UITextAutocapitalizationType = 'none' | 'words' | 'sentences' | 'allCharacters';

const inputMode: Record<UIKeyboardType, string> = {
  default: 'text', asciiCapable: 'text', numbersAndPunctuation: 'text', URL: 'url', numberPad: 'numeric', phonePad: 'tel',
  namePhonePad: 'text', emailAddress: 'email', decimalPad: 'decimal', twitter: 'text', webSearch: 'search', asciiCapableNumberPad: 'numeric',
};
const enterHint: Partial<Record<UIReturnKeyType, string>> = { go: 'go', google: 'search', yahoo: 'search', search: 'search', send: 'send', next: 'next', done: 'done', join: 'go', route: 'go', continue: 'next' };

/** UITextFieldDelegate (the methods the kit calls). */
export interface UITextFieldDelegate {
  /** textFieldDidBeginEditing(_:) */
  textFieldDidBeginEditing?(textField: UITextField): void;
  /** textFieldDidEndEditing(_:) */
  textFieldDidEndEditing?(textField: UITextField): void;
  /** textFieldShouldReturn(_:) — return false to handle Return yourself (e.g. move to the next field). */
  textFieldShouldReturn?(textField: UITextField): boolean;
  /**
   * textField(_:shouldChangeCharactersIn:replacementString:) — asked before typing, pasting or deleting replaces the
   * characters in `range` (UTF-16, as NSRange) with `string`; return false to keep the text (and, say, insert an
   * edited version yourself).
   */
  shouldChangeCharactersIn?(textField: UITextField, range: NSRange, string: string): boolean;
}

export class UITextField extends UIControl {
  static override properties = {
    ...UIControl.properties,
    text: {},
    placeholder: {},
    font: {},
    textColor: { attribute: 'text-color' },
    textAlignment: { attribute: 'text-alignment' },
    borderStyle: { attribute: 'border-style' },
    clearButtonMode: { attribute: 'clear-button-mode' },
    leftViewMode: { attribute: 'left-view-mode' },
    rightViewMode: { attribute: 'right-view-mode' },
    isSecureTextEntry: { type: Boolean, attribute: 'is-secure-text-entry' },
    keyboardType: { attribute: 'keyboard-type' },
    returnKeyType: { attribute: 'return-key-type' },
    autocapitalizationType: { attribute: 'autocapitalization-type' },
    autocorrectionType: { attribute: 'autocorrection-type' },
    clearsOnBeginEditing: { type: Boolean, attribute: 'clears-on-begin-editing' },
    adjustsFontForContentSizeCategory: { type: Boolean, attribute: 'adjusts-font-for-content-size-category' },
    spellCheckingType: { attribute: 'spell-checking-type' },
    isEditing: { type: Boolean, attribute: 'editing', reflect: true },
  };
  text = '';
  placeholder: string | null = null;
  font: string | UIFont | null = 'body';
  textColor: string | UIColor | null = null;
  textAlignment: NSTextAlignment = 'natural';
  borderStyle: UITextBorderStyle = 'none';
  clearButtonMode: UITextFieldViewMode = 'never';
  leftViewMode: UITextFieldViewMode = 'never';
  rightViewMode: UITextFieldViewMode = 'never';
  isSecureTextEntry = false;
  keyboardType: UIKeyboardType = 'default';
  returnKeyType: UIReturnKeyType = 'default';
  autocapitalizationType: UITextAutocapitalizationType = 'sentences';
  autocorrectionType: 'default' | 'no' | 'yes' = 'default';
  /** UITextInputTraits.spellCheckingType */
  spellCheckingType: 'default' | 'no' | 'yes' = 'default';
  clearsOnBeginEditing = false;
  /** adjustsFontForContentSizeCategory: re-scales a UIFontMetrics-scaled font for the field's content size category. */
  adjustsFontForContentSizeCategory = false;
  /** UITextField.delegate */
  delegate: UITextFieldDelegate | null = null;
  isEditing = false;

  protected override get handlesOwnTracking() { return true; }

  static override styles = [UIControl.baseStyles, css`
    :host { display: flex; align-items: center; position: relative; min-width: 0; cursor: text; }
    :host([border-style=roundedRect]) { height: var(--ui-m-text-field-rounded-rect-height); padding: 0 var(--ui-m-text-field-rounded-rect-inset-h); }
    :host([border-style=line]), :host([border-style=bezel]) { height: 30px; padding: 0 7px; }
    input { all: unset; flex: 1; min-width: 0; height: 100%; caret-color: var(--ui-tint); }
    input::placeholder { color: var(--ui-color-placeholder-text); opacity: 1; }
    .clear { all: unset; display: flex; align-items: center; padding-inline-start: 6px; cursor: default; }
    .side { display: flex; align-items: center; }
    ::slotted(*) { flex: none; }
  `];

  get inputElement(): HTMLInputElement | null { return this.renderRoot.querySelector('input'); }
  /** -[UIResponder becomeFirstResponder] */
  override becomeFirstResponder() { this.inputElement?.focus(); return true; }
  /** -[UIResponder resignFirstResponder] */
  override resignFirstResponder() { this.inputElement?.blur(); return true; }
  override get canBecomeFirstResponder() { return true; }
  override get isFirstResponder() { return this.shadowRoot?.activeElement?.tagName === 'INPUT'; }
  override focus() { this.becomeFirstResponder(); }
  /** selectAll(_:) (UIResponderStandardEditActions): selects the field's whole text, as Select All does. */
  selectAll(_sender: unknown) { this.inputElement?.select(); }

  protected visible(mode: UITextFieldViewMode, hasText = true) {
    switch (mode) {
      case 'always': return true;
      case 'whileEditing': return this.isEditing && hasText;
      case 'unlessEditing': return !this.isEditing;
      default: return false;
    }
  }

  /** Asks the delegate's textField(_:shouldChangeCharactersIn:replacementString:) before the edit applies. */
  private onBeforeInput = (e: InputEvent) => {
    const ask = this.delegate?.shouldChangeCharactersIn;
    if (!ask) return;
    const change = proposedChange(e.target as HTMLInputElement, e);
    if (change && ask.call(this.delegate, this, change.range, change.string) === false) e.preventDefault();
  };

  protected onInput(e: Event) {
    this.text = (e.target as HTMLInputElement).value;
    this.sendActions('editingChanged', { text: this.text });
  }

  protected override updated(changed: PropertyValues) {
    super.updated(changed);
    this.removeAttribute('tabindex');
  }

  protected renderBorder() {
    switch (this.borderStyle) {
      case 'roundedRect':
        return html`<ui-shape part="border" .radius=${5} curve="continuous" fill="var(--ui-color-system-background)" stroke="var(--ui-color-system-gray4)" stroke-width="0.5"></ui-shape>`;
      case 'line': return html`<ui-shape part="border" radius=${0} fill="var(--ui-color-system-background)" stroke="var(--ui-color-label)" stroke-width="1"></ui-shape>`;
      case 'bezel': return html`<ui-shape part="border" radius=${0} fill="var(--ui-color-system-background)" stroke="var(--ui-color-system-gray)" stroke-width="1"></ui-shape>`;
      default: return nothing;
    }
  }

  protected renderLeading(): unknown {
    return this.visible(this.leftViewMode) ? html`<span class="side"><slot name="left-view"></slot></span>` : nothing;
  }

  protected renderClearButton(): unknown {
    if (!this.visible(this.clearButtonMode, !!this.text)) return nothing;
    return html`<button class="clear" part="clear-button" aria-label="Clear text" tabindex="-1"
        @pointerdown=${(e: Event) => e.preventDefault()}
        @click=${() => { this.text = ''; this.sendActions('editingChanged', { text: '' }); this.inputElement?.focus(); }}>
      <ui-image-view image="xmark.circle.fill" point-size="15" tint-color="tertiaryLabel"></ui-image-view></button>`;
  }

  protected inputStyle() {
    const font = this.adjustsFontForContentSizeCategory && this.font instanceof UIFont ? this.font.adjusted(this.traitCollection) : this.font;
    return `${fontDeclarations(font)};color:${cssColor(this.textColor, 'var(--ui-color-label)')};text-align:${textAlignCSS(this.textAlignment)}`;
  }

  #tapStartsEditing = false;

  protected override render() {
    const autocap = { none: 'off', words: 'words', sentences: 'sentences', allCharacters: 'characters' }[this.autocapitalizationType];
    return html`${this.renderBorder()}${this.renderLeading()}
      <input part="input" .value=${this.text} placeholder=${this.placeholder ?? ''} type=${this.isSecureTextEntry ? 'password' : 'text'}
        inputmode=${inputMode[this.keyboardType]} enterkeyhint=${enterHint[this.returnKeyType] ?? 'enter'} autocapitalize=${autocap}
        autocorrect=${this.autocorrectionType === 'no' ? 'off' : 'on'} ?disabled=${!this.effectivelyEnabled} style=${this.inputStyle()}
        @beforeinput=${this.onBeforeInput}
        @input=${this.onInput}
        @pointerdown=${() => { this.#tapStartsEditing = !this.isEditing; }}
        @click=${(e: Event) => { if (this.#tapStartsEditing) snapCaretToWordBoundary(e.currentTarget as HTMLInputElement); this.#tapStartsEditing = false; }}
        spellcheck=${this.spellCheckingType === 'no' ? 'false' : 'true'}
        @focus=${() => { this.isEditing = true; if (this.clearsOnBeginEditing) this.text = ''; this.sendActions('editingDidBegin'); this.delegate?.textFieldDidBeginEditing?.(this); }}
        @blur=${() => { this.isEditing = false; this.sendActions('editingDidEnd', { text: this.text }); this.delegate?.textFieldDidEndEditing?.(this); }}
        @keydown=${(e: KeyboardEvent) => {
          if (e.key !== 'Enter') return;
          // textFieldShouldReturn(_:) decides; false keeps the default (end editing, primary action) from happening.
          if (this.delegate?.textFieldShouldReturn?.(this) === false) { e.preventDefault(); return; }
          this.sendActions('primaryActionTriggered'); this.sendActions('editingDidEndOnExit');
        }} />
      ${this.renderClearButton()}
      ${this.visible(this.rightViewMode) ? html`<span class="side"><slot name="right-view"></slot></span>` : nothing}`;
  }
}
/**
 * A tap that starts editing puts the caret at the nearest word boundary, as UIKit does: a tap inside a word goes to its
 * nearer end ("downlo|ads" → "downloads|"). Taps while editing place the caret exactly.
 */
export function snapCaretToWordBoundary(input: HTMLInputElement | HTMLTextAreaElement) {
  const i = input.selectionStart, j = input.selectionEnd;
  if (i === null || i !== j) return;
  const v = input.value;
  let start = i, end = i;
  while (start > 0 && !/\s/.test(v[start - 1])) start--;
  while (end < v.length && !/\s/.test(v[end])) end++;
  if (start === i || end === i) return;
  const k = i - start <= end - i ? start : end;
  input.setSelectionRange(k, k);
}

/** The replacement a beforeinput event proposes, as UITextFieldDelegate sees it: the range it replaces and the new string. */
function proposedChange(input: HTMLInputElement, e: InputEvent): { range: NSRange; string: string } | null {
  const start = input.selectionStart ?? input.value.length;
  const end = input.selectionEnd ?? start;
  const collapsed = start === end;
  switch (e.inputType) {
    case 'deleteContentBackward':
      return { range: collapsed ? { location: Math.max(0, start - 1), length: start > 0 ? 1 : 0 } : { location: start, length: end - start }, string: '' };
    case 'deleteContentForward':
      return { range: collapsed ? { location: start, length: start < input.value.length ? 1 : 0 } : { location: start, length: end - start }, string: '' };
    case 'deleteByCut': case 'deleteContent': case 'deleteWordBackward': case 'deleteWordForward':
    case 'deleteSoftLineBackward': case 'deleteSoftLineForward': case 'deleteHardLineBackward': case 'deleteHardLineForward':
      return { range: { location: start, length: end - start }, string: '' };
    default: {
      const string = e.data ?? e.dataTransfer?.getData('text/plain') ?? null;
      return string === null ? null : { range: { location: start, length: end - start }, string };
    }
  }
}

define('ui-text-field', UITextField);
declare global { interface HTMLElementTagNameMap { 'ui-text-field': UITextField } }
