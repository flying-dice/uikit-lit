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
    maxLength: { type: Number, attribute: 'maxlength' },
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
    spellCheckingType: { attribute: 'spell-checking-type' },
    isEditing: { type: Boolean, attribute: 'editing', reflect: true },
  };
  text = '';
  placeholder: string | null = null;
  /** Native input limit, measured in UTF-16 code units. */
  maxLength: number | null = null;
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
  /** UITextField.delegate */
  delegate: UITextFieldDelegate | null = null;
  isEditing = false;

  protected override get handlesOwnTracking() { return true; }

  static override styles = [UIControl.baseStyles, css`
    :host { display: flex; align-items: center; position: relative; min-width: 0; cursor: text; }
    /* A touch area past the drawn field (--ui-text-field-touch-height tall, centred; none by default): an app layer can
       draw a one-line field at its text's height (a value row's field) and still make it a 44 pt target. A press there
       starts editing, as a tap anywhere in a UITextField does. */
    :host::before { content: ''; position: absolute; inset-inline: 0; inset-block: min(0px, calc((100% - var(--ui-text-field-touch-height, 0px)) / 2)); }
    :host([border-style=roundedRect]) { height: var(--ui-m-text-field-rounded-rect-height); padding: 0 var(--ui-m-text-field-rounded-rect-inset-h); }
    :host([border-style=line]), :host([border-style=bezel]) { height: 30px; padding: 0 7px; }
    input { all: unset; flex: 1; min-width: 0; height: 100%; caret-color: transparent; -webkit-user-select: text; user-select: text; }
    /* The insertion point is drawn by the kit (UIKit measured: opaque #426BF2 in light and dark, 2 pt wide, a full line high; override with --ui-text-cursor), because headless and
       unfocused-window browsers don't paint the native caret. Steady for 5 s after any caret movement, then it blinks. */
    .caret { display: none; position: absolute; left: 0; top: 0; width: 2px; border-radius: 1px; background: var(--ui-text-cursor, rgb(66 107 242)); pointer-events: none; }
    :host([editing]) .caret.on { display: block; animation: ui-caret-blink 1.06s step-end 5s infinite; }
    @media (prefers-reduced-motion: reduce) { :host([editing]) .caret.on { animation: none; } }
    @keyframes ui-caret-blink { 0%, 50% { opacity: 1; } 50.01%, 100% { opacity: 0; } }
    .mirror { position: absolute; visibility: hidden; white-space: pre; pointer-events: none; left: 0; top: 0; }
    input::placeholder { color: var(--ui-color-placeholder-text); opacity: 1; }
    .clear { all: unset; display: flex; align-items: center; padding-inline-start: 6px; cursor: default; }
    .side { display: flex; align-items: center; }
    ::slotted(*) { flex: none; }
    /* The text, the clear button and the side views stay over the touch area, so a press on them reaches them. */
    input, .clear, .side { position: relative; }
  `];

  get inputElement(): HTMLInputElement | null { return this.renderRoot.querySelector('input'); }
  /** A press on the field outside its input (its touch area, its padding) starts editing there. */
  #onHostPointerDown = (e: PointerEvent) => {
    if (e.composedPath()[0] !== this || !this.effectivelyEnabled) return;
    const input = this.inputElement;
    if (!input || this.shadowRoot?.activeElement === input) return;
    e.preventDefault();
    input.focus();
  };
  override connectedCallback() { super.connectedCallback(); this.addEventListener('pointerdown', this.#onHostPointerDown); }
  override disconnectedCallback() { super.disconnectedCallback(); this.removeEventListener('pointerdown', this.#onHostPointerDown); }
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

  /** Positions the kit-drawn insertion point from the input's selection: text width up to selectionStart, measured on a hidden mirror. */
  protected placeCaret = () => {
    const input = this.inputElement, caret = this.renderRoot.querySelector<HTMLElement>('.caret'), mirror = this.renderRoot.querySelector<HTMLElement>('.mirror');
    if (!input || !caret || !mirror) return;
    const start = input.selectionStart, end = input.selectionEnd;
    if (start === null || start !== end || !this.isEditing) { caret.classList.remove('on'); return; }
    const cs = getComputedStyle(input);
    mirror.style.font = cs.font; mirror.style.letterSpacing = cs.letterSpacing; mirror.style.lineHeight = cs.lineHeight;
    const shown = (s: string) => (this.isSecureTextEntry ? '\u2022'.repeat(s.length) : s);
    mirror.textContent = shown(input.value.slice(0, start));
    const before = mirror.getBoundingClientRect().width;
    mirror.textContent = shown(input.value);
    const whole = mirror.getBoundingClientRect().width;
    const room = input.clientWidth;
    const align = cs.textAlign;
    const offset = whole >= room ? -input.scrollLeft : align === 'center' ? (room - whole) / 2 : (align === 'right' || align === 'end') ? room - whole : 0;
    const lineHeight = Math.round(parseFloat(cs.fontSize) * 1.294) || mirror.offsetHeight;
    caret.style.height = `${lineHeight}px`;
    caret.style.transform = `translate(${input.offsetLeft + offset + before}px, ${input.offsetTop + (input.offsetHeight - lineHeight) / 2}px)`;
    caret.classList.remove('on'); void caret.offsetWidth; caret.classList.add('on');
  };

  protected onInput(e: Event) {
    this.text = (e.target as HTMLInputElement).value;
    queueMicrotask(this.placeCaret);
    this.sendActions('editingChanged', { text: this.text });
  }

  protected override updated(changed: PropertyValues) {
    super.updated(changed);
    this.removeAttribute('tabindex');
  }

  protected renderBorder() {
    switch (this.borderStyle) {
      case 'roundedRect':
        // Fleet: a 1 px hairline border, and a 2 px accent ring while editing.
        return html`<ui-shape part="border" .radius=${6} fill="var(--ui-color-system-background)" stroke=${this.isEditing ? 'var(--ui-tint)' : 'color-mix(in srgb, var(--ui-color-label) 22%, transparent)'} stroke-width=${this.isEditing ? 2 : 1}></ui-shape>`;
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
    const font = this.font;
    return `${fontDeclarations(font)};color:${cssColor(this.textColor, 'var(--ui-color-label)')};text-align:${textAlignCSS(this.textAlignment)}`;
  }

  #tapStartsEditing = false;

  protected get inputRole(): string | undefined { return undefined; }

  protected override render() {
    const autocap = { none: 'off', words: 'words', sentences: 'sentences', allCharacters: 'characters' }[this.autocapitalizationType];
    return html`${this.renderBorder()}${this.renderLeading()}
      <input part="input" .value=${this.text} placeholder=${this.placeholder ?? ''} type=${this.isSecureTextEntry ? 'password' : 'text'}
        role=${this.inputRole ?? nothing} maxlength=${this.maxLength ?? nothing}
        inputmode=${inputMode[this.keyboardType]} enterkeyhint=${enterHint[this.returnKeyType] ?? 'enter'} autocapitalize=${autocap}
        autocorrect=${this.autocorrectionType === 'no' ? 'off' : 'on'} ?disabled=${!this.effectivelyEnabled} style=${this.inputStyle()}
        @beforeinput=${this.onBeforeInput}
        @input=${this.onInput}
        @keyup=${this.placeCaret} @pointerup=${this.placeCaret} @select=${this.placeCaret} @scroll=${this.placeCaret}
        @pointerdown=${() => { this.#tapStartsEditing = !this.isEditing; }}
        @click=${(e: Event) => { if (this.#tapStartsEditing) snapCaretToWordBoundary(e.currentTarget as HTMLInputElement); this.#tapStartsEditing = false; this.placeCaret(); }}
        spellcheck=${this.spellCheckingType === 'no' ? 'false' : 'true'} aria-label=${this.accessibilityLabel ?? nothing}
        @focus=${() => { this.isEditing = true; this.updateComplete.then(this.placeCaret); if (this.clearsOnBeginEditing) this.text = ''; this.sendActions('editingDidBegin'); this.delegate?.textFieldDidBeginEditing?.(this); }}
        @blur=${() => { this.isEditing = false; this.sendActions('editingDidEnd', { text: this.text }); this.delegate?.textFieldDidEndEditing?.(this); }}
        @keydown=${(e: KeyboardEvent) => {
          if (e.key !== 'Enter') return;
          // textFieldShouldReturn(_:) decides; false keeps the default (end editing, primary action) from happening.
          if (this.delegate?.textFieldShouldReturn?.(this) === false) { e.preventDefault(); return; }
          this.sendActions('primaryActionTriggered'); this.sendActions('editingDidEndOnExit');
        }} />
      <span class="mirror" aria-hidden="true"></span><span class="caret" part="caret" aria-hidden="true"></span>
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
