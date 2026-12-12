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
import { UIAction, UIMenu, UIContextMenuConfiguration } from '../../foundation/menu.js';
import type { NSAttributedString, NSAttributes, NSRange, NSTextAttachment } from '../../foundation/attributed-string.js';
import { UIEditMenuConfiguration, UIEditMenuInteraction } from '../../foundation/edit-menu-interaction.js';
import type { UIMenuElement } from '../../foundation/menu.js';
import { closestComposed } from '../../foundation/view.js';
import { UIPasteboard } from '../../foundation/pasteboard.js';
import { snapCaretToWordBoundary } from './text-field.js';
import type { UIContextMenuView } from '../organisms/context-menu.js';
import './image-view.js';
import { fontDeclarations, lineMetrics, attributedRunStyle, paragraphStyleCSS, paragraphStrutCSS, lineSeparated, attachmentBoundsCSS } from '../shared.js';
import { UIFont } from '../../foundation/font.js';
import { UIImage } from '../../foundation/image.js';

/** UITextItem.Content: `.link(URL)`, `.textAttachment(NSTextAttachment)` or `.tag(String)`. */
export type UITextItemContent = { kind: 'link'; url: string } | { kind: 'textAttachment'; attachment: NSTextAttachment } | { kind: 'tag'; tag: string };
/** UITextItem: what was tapped (`textItem.content`), with the text it covers. */
export interface UITextItem { content: UITextItemContent; range: NSRange; text: string; /** The link URL, for `.link` content. */ link: string | null }

/** UITextItem.MenuConfiguration(preview:menu:) — preview 'default' (the link text) or { view } (e.g. an issue preview). */
export class UITextItemMenuConfiguration {
  readonly preview: 'default' | { view: HTMLElement } | null;
  readonly menu: UIMenu;
  constructor(init: { preview?: 'default' | { view: HTMLElement } | null; menu: UIMenu }) { this.preview = init.preview ?? 'default'; this.menu = init.menu; }
}

export interface UITextViewDelegate {
  textViewDidBeginEditing?(textView: UITextView): void;
  textViewDidChange?(textView: UITextView): void;
  textViewDidEndEditing?(textView: UITextView): void;
  /** textView(_:primaryActionFor:defaultAction:) — the action for a tapped link; null cancels it. */
  primaryActionFor?(textView: UITextView, textItem: UITextItem, defaultAction: UIAction): UIAction | null;
  /** textView(_:menuConfigurationFor:defaultMenu:) — the menu (and preview) for a long-pressed or right-clicked link; null: none. */
  menuConfigurationFor?(textView: UITextView, textItem: UITextItem, defaultMenu: UIMenu): UITextItemMenuConfiguration | null;
  /**
   * textView(_:editMenuForTextIn:suggestedActions:) — the edit menu for a secondary click (or long press) in the text:
   * `UIMenu({ children: [...suggestedActions, more] })`; null shows the suggested actions. Without this method the
   * browser's own menu appears.
   */
  editMenuForTextIn?(textView: UITextView, range: NSRange, suggestedActions: UIMenuElement[]): UIMenu | null;
}

/** UITextPosition: a place in a text input's text (here, a UTF-16 offset). */
export class UITextPosition {
  constructor(readonly offset: number) {}
}

/** UITextRange: a range of a text input's text, from start to end. */
export class UITextRange {
  constructor(readonly start: UITextPosition, readonly end: UITextPosition) {}
  /** UITextRange.isEmpty: an insertion point. */
  get isEmpty(): boolean { return this.start.offset === this.end.offset; }
}

/**
 * NSTextContainer (UITextView.textContainer): the region text lays out in. lineFragmentPadding insets every line from
 * the container's sides, 5 pt by default; set it to 0 to line text up with a label's.
 */
export class NSTextContainer {
  #lineFragmentPadding = 5;
  constructor(private readonly textView: { requestUpdate(): void }) {}
  /** NSTextContainer.lineFragmentPadding */
  get lineFragmentPadding(): number { return this.#lineFragmentPadding; }
  set lineFragmentPadding(value: number) { this.#lineFragmentPadding = value; this.textView.requestUpdate(); }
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
    autocorrectionType: { attribute: 'autocorrection-type' },
    spellCheckingType: { attribute: 'spell-checking-type' },
  };
  text = '';
  attributedText: NSAttributedString | null = null;
  font: string | UIFont | null = null;
  /**
   * UIScrollView.alwaysBounceVertical / alwaysBounceHorizontal. A browser never rubber-bands content that fits, which
   * is UIKit's false; true has no visible effect here.
   */
  alwaysBounceVertical = false;
  alwaysBounceHorizontal = false;

  /**
   * UIScrollView.contentInsetAdjustmentBehavior: with .automatic (the default), a scrolling text view that Auto Layout
   * places under its controller's bars pads its text by the overlap, so the first line starts below the navigation bar
   * and the last clears the toolbar, as in UIKit. .never keeps the text at the edges.
   */
  contentInsetAdjustmentBehavior: 'automatic' | 'scrollableAxes' | 'never' | 'always' = 'automatic';
  /**
   * UITextView.linkTextAttributes: the attributes link runs draw with, over their own. null (the default) is UIKit's:
   * the tint colour, whatever foreground colour the run has.
   */
  linkTextAttributes: NSAttributes | null = null;
  #safeAreaOverlap = { top: 0, bottom: 0 };
  /** UIScrollView.adjustedContentInset: the safe-area adjustment (contentInset is zero here). */
  get adjustedContentInset(): { top: number; left: number; bottom: number; right: number } {
    const o = this.contentInsetAdjustmentBehavior === 'never' || !this.isScrollEnabled ? { top: 0, bottom: 0 } : this.#safeAreaOverlap;
    return { top: o.top, left: 0, bottom: o.bottom, right: 0 };
  }
  /** @internal Auto Layout reports how much of the safe area (bars, window insets) the text view's frame covers. */
  adjustContentInsetForSafeArea(overlap: { top: number; bottom: number }) {
    if (overlap.top === this.#safeAreaOverlap.top && overlap.bottom === this.#safeAreaOverlap.bottom) return;
    this.#safeAreaOverlap = overlap;
    this.requestUpdate();
  }

  // ── UITextInput (positions and the selection, for an editable text view) ──
  /** UITextInput.beginningOfDocument */
  get beginningOfDocument(): UITextPosition { return new UITextPosition(0); }
  /** UITextInput.endOfDocument */
  get endOfDocument(): UITextPosition { return new UITextPosition(this.text.length); }
  /** position(from:offset:) — null outside the text. */
  position(from: UITextPosition, options: { offset: number }): UITextPosition | null {
    const offset = from.offset + options.offset;
    return offset < 0 || offset > this.text.length ? null : new UITextPosition(offset);
  }
  /** offset(from:to:) */
  offset(from: UITextPosition, options: { to: UITextPosition }): number { return options.to.offset - from.offset; }
  /**
   * replace(_:withText:) — replaces a range as typing would, so the text's undo records it. Like UIKit, it doesn't call
   * textViewDidChange (callers that need it call it).
   */
  replace(range: UITextRange, options: { withText: string }) {
    const ta = this.renderRoot?.querySelector('textarea') as HTMLTextAreaElement | null;
    if (!ta) {
      this.text = this.text.slice(0, range.start.offset) + options.withText + this.text.slice(range.end.offset);
      return;
    }
    this.#replacing = true;
    try {
      ta.focus();
      ta.setSelectionRange(range.start.offset, range.end.offset);
      // execCommand keeps the textarea's own undo stack (⌘Z undoes the insertion); setRangeText where it's unavailable.
      if (!document.execCommand('insertText', false, options.withText)) {
        ta.setRangeText(options.withText, range.start.offset, range.end.offset, 'end');
      }
      this.text = ta.value;
      this.autoSize();
    } finally { this.#replacing = false; }
  }
  #replacing = false;

  // ── Standard edit actions (UIResponderStandardEditActions) ──
  /** The selected range now (a secondary click can move the selection before the menu opens). */
  get selectedRange(): NSRange {
    const ta = this.renderRoot?.querySelector('textarea') as HTMLTextAreaElement | null;
    if (ta) return { location: ta.selectionStart, length: ta.selectionEnd - ta.selectionStart };
    const root = this.renderRoot as ShadowRoot & { getSelection?: () => Selection | null };
    const selected = (root.getSelection?.() ?? document.getSelection())?.toString() ?? '';
    const location = selected ? this.#plainText.indexOf(selected) : -1;
    return location < 0 ? { location: 0, length: 0 } : { location, length: selected.length };
  }
  get #plainText(): string { return this.attributedText?.string ?? this.text; }
  /** copy(_:) */
  copy(_sender: unknown) {
    const r = this.selectedRange;
    if (r.length) UIPasteboard.general.string = this.#plainText.slice(r.location, r.location + r.length);
  }
  /** cut(_:) */
  cut(sender: unknown) {
    const r = this.selectedRange;
    if (!r.length || !this.isEditable) return;
    this.copy(sender);
    this.replace(new UITextRange(new UITextPosition(r.location), new UITextPosition(r.location + r.length)), { withText: '' });
    this.delegate?.textViewDidChange?.(this);
  }
  /** paste(_:) — the system clipboard when the page may read it, else the app's pasteboard. */
  paste(_sender: unknown) {
    if (!this.isEditable) return;
    const r = this.selectedRange;
    const insert = (text: string | null) => {
      if (!text) return;
      this.replace(new UITextRange(new UITextPosition(r.location), new UITextPosition(r.location + r.length)), { withText: text });
      this.delegate?.textViewDidChange?.(this);
    };
    const fallback = UIPasteboard.general.string;
    if (typeof navigator !== 'undefined' && navigator.clipboard?.readText) navigator.clipboard.readText().then(insert, () => insert(fallback));
    else insert(fallback);
  }
  /** selectAll(_:) */
  selectAll(_sender: unknown) {
    const ta = this.renderRoot?.querySelector('textarea') as HTMLTextAreaElement | null;
    if (ta) { ta.focus(); ta.select(); return; }
    const text = this.renderRoot?.querySelector('.text');
    if (text) document.getSelection()?.selectAllChildren(text);
  }

  // ── Edit menu (UIEditMenuInteraction) ──
  #editMenuRange: NSRange = { location: 0, length: 0 };
  #editMenu = new UIEditMenuInteraction({
    menuFor: (_interaction, _configuration, suggested) => this.delegate?.editMenuForTextIn?.(this, this.#editMenuRange, suggested) ?? null,
  });
  /** The standard actions for a range: Cut, Copy, Paste, Select All, as they apply. */
  #suggestedActions(range: NSRange): UIMenuElement[] {
    const actions: UIMenuElement[] = [];
    if (this.isEditable && range.length) actions.push(new UIAction({ title: 'Cut', image: 'scissors', handler: () => this.cut(null) }));
    if (range.length) actions.push(new UIAction({ title: 'Copy', image: 'document.on.document', handler: () => this.copy(null) }));
    if (this.isEditable) actions.push(new UIAction({ title: 'Paste', image: 'document.on.clipboard', handler: () => this.paste(null) }));
    if (range.length < this.#plainText.length) actions.push(new UIAction({ title: 'Select All', handler: () => this.selectAll(null) }));
    return actions;
  }
  /** A secondary click (or long press) in the text: the delegate's edit menu, at the pointer. */
  #onContextMenu = (e: MouseEvent) => {
    if (!this.delegate?.editMenuForTextIn || (e.target as Element | null)?.closest?.('a')) return;
    e.preventDefault();
    if (!this.#editMenu.view) this.addInteraction(this.#editMenu);
    this.#editMenuRange = this.selectedRange;
    const r = this.getBoundingClientRect();
    const k = r.width && this.offsetWidth ? r.width / this.offsetWidth : 1;
    const point = { x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k };
    this.#editMenu.presentEditMenu(UIEditMenuConfiguration.configuration(null, point), this.#suggestedActions(this.#editMenuRange));
  };

  /** textRange(from:to:) — `textView.textRange(start, { to: end })`. */
  textRange(from: UITextPosition, options: { to: UITextPosition }): UITextRange | null {
    const length = this.text.length;
    if (from.offset < 0 || from.offset > length || options.to.offset < 0 || options.to.offset > length) return null;
    return from.offset <= options.to.offset ? new UITextRange(from, options.to) : new UITextRange(options.to, from);
  }
  /** UITextInput.selectedTextRange: the selection or insertion point; setting it moves the caret (`textRange(end, { to: end })`). */
  get selectedTextRange(): UITextRange | null {
    const ta = this.renderRoot?.querySelector('textarea') as HTMLTextAreaElement | null;
    if (!ta) return null;
    return new UITextRange(new UITextPosition(ta.selectionStart), new UITextPosition(ta.selectionEnd));
  }
  set selectedTextRange(range: UITextRange | null) {
    const ta = this.renderRoot?.querySelector('textarea') as HTMLTextAreaElement | null;
    if (!range) return;
    // Before the first render (a text view set up and focused in the same turn) the selection waits for the textarea.
    if (!ta) { this.#pendingSelection = range; this.requestUpdate(); return; }
    ta.setSelectionRange(range.start.offset, range.end.offset);
  }
  #pendingSelection: UITextRange | null = null;
  #pendingFocus = false;

  textColor: string | UIColor | null = null;
  textAlignment: 'natural' | 'left' | 'center' | 'right' | 'justified' = 'natural';
  isEditable = true;
  isSelectable = true;
  isScrollEnabled = true;
  /** UITextView.textContainerInset (default 8 pt top and bottom, 0 sides; textContainer.lineFragmentPadding adds 5 pt). */
  textContainerInset = { top: 8, left: 0, bottom: 8, right: 0 };
  /** UITextView.textContainer: `textView.textContainer.lineFragmentPadding = 0` lines text up with labels. */
  readonly textContainer = new NSTextContainer(this);
  autocapitalizationType: 'none' | 'words' | 'sentences' | 'allCharacters' = 'sentences';
  /** UITextInputTraits.autocorrectionType (code, identifiers: .no) */
  autocorrectionType: 'default' | 'no' | 'yes' = 'default';
  /** UITextInputTraits.spellCheckingType */
  spellCheckingType: 'default' | 'no' | 'yes' = 'default';
  delegate: UITextViewDelegate | null = null;
  #tapStartsEditing = false;

  static override styles = [UIView.baseStyles, css`
    :host { display: block; position: relative; min-height: 0; }
    :host([scroll-enabled=false]) { overflow: visible; }
    textarea, .text { box-sizing: border-box; width: 100%; margin: 0; border: 0; outline: none; background: transparent; resize: none;
      color: inherit; font: inherit; letter-spacing: inherit; overflow-wrap: anywhere; }
    textarea { display: block; height: 100%; caret-color: var(--ui-tint); }
    .text { white-space: pre-wrap; }
    .text { -webkit-user-select: text; user-select: text; -webkit-touch-callout: default; }
    .text.unselectable { user-select: none; -webkit-user-select: none; }
    /* Paragraph spacing adds (spacing after + spacing before); block margins would collapse, flex items' don't. */
    .text:has(> .p) { display: flex; flex-direction: column; }
    .p { margin: 0; min-height: 1lh; }
    /* TextKit's used height drops the last paragraph's spacing after (it separates paragraphs only). */
    .p:last-child { margin-bottom: 0 !important; }
    a { color: var(--ui-tint); text-decoration: none; cursor: pointer; }
  `];

  /** UITextView.isFirstResponder */
  override get isFirstResponder() { return this.shadowRoot?.activeElement?.tagName === 'TEXTAREA'; }
  override get canBecomeFirstResponder() { return true; }
  /** becomeFirstResponder(): focuses the text, now or as soon as it's rendered (UIKit takes it immediately). */
  override becomeFirstResponder() {
    const ta = this.renderRoot?.querySelector('textarea') as HTMLTextAreaElement | null;
    if (ta) ta.focus(); else { this.#pendingFocus = true; this.requestUpdate(); }
    return true;
  }
  override resignFirstResponder() { (this.renderRoot.querySelector('textarea') as HTMLTextAreaElement | null)?.blur(); return true; }

  private autoSize() {
    if (this.isScrollEnabled) return;
    const ta = this.renderRoot.querySelector('textarea') as HTMLTextAreaElement | null;
    if (!ta) return;
    // Not laid out yet (inside a sheet that isn't showing): measure when it gets a width instead of fixing 0.
    if (!ta.offsetWidth) return;
    const before = ta.style.height;
    ta.style.height = 'auto';
    ta.style.height = `${ta.scrollHeight}px`;
    // The content height is the text view's intrinsic height: an Auto Layout host measured before this ran is stale.
    if (ta.style.height !== before) this.invalidateIntrinsicContentSize();
  }

  /** Re-measures a non-scrolling text view when its width changes or it first gets laid out. */
  #widthObserver: ResizeObserver | null = null;
  #observedWidth = 0;

  override disconnectedCallback() {
    super.disconnectedCallback();
    this.#widthObserver?.disconnect();
    this.#widthObserver = null;
  }

  protected override updated(changed: PropertyValues) {
    super.updated(changed);
    this.autoSize();
    const ta = this.renderRoot.querySelector('textarea') as HTMLTextAreaElement | null;
    if (ta && this.#pendingFocus) { this.#pendingFocus = false; ta.focus(); }
    if (ta && this.#pendingSelection) { const r = this.#pendingSelection; this.#pendingSelection = null; ta.setSelectionRange(r.start.offset, r.end.offset); }
    if (!this.#widthObserver && typeof ResizeObserver !== 'undefined') {
      this.#widthObserver = new ResizeObserver(([entry]) => {
        const width = entry.contentRect.width;
        if (width === this.#observedWidth) return;
        this.#observedWidth = width;
        this.autoSize();
      });
      this.#widthObserver.observe(this);
    }
  }

  private defaultLinkAction(item: UITextItem) {
    return new UIAction({ title: 'Open Link', image: 'safari', handler: () => { if (item.link) window.open(item.link, '_blank', 'noopener'); } });
  }

  private onLink(e: Event, item: UITextItem) {
    e.preventDefault();
    if (this.#menuShown) { this.#menuShown = false; return; }
    const fallback = this.defaultLinkAction(item);
    const action = this.delegate?.primaryActionFor ? this.delegate.primaryActionFor(this, item, fallback) : fallback;
    action?.handler?.(action);
  }

  #menuShown = false;
  /** A link's context menu (long press or right click): textView(_:menuConfigurationFor:defaultMenu:). */
  private showLinkMenu(anchor: HTMLElement, item: UITextItem): boolean {
    const defaultMenu = new UIMenu({ children: [
      this.defaultLinkAction(item),
      new UIAction({ title: 'Copy Link', image: 'document.on.document', handler: () => { UIPasteboard.general.string = item.link ?? item.text; } }),
    ] });
    const cfg = this.delegate?.menuConfigurationFor ? this.delegate.menuConfigurationFor(this, item, defaultMenu) : new UITextItemMenuConfiguration({ menu: defaultMenu });
    if (!cfg) return false;
    const preview = cfg.preview && cfg.preview !== 'default' ? cfg.preview.view : null;
    const view = document.createElement('ui-context-menu') as UIContextMenuView;
    view.configuration = new UIContextMenuConfiguration({ previewProvider: preview ? () => preview : null, actionProvider: () => cfg.menu });
    view.source = anchor;
    (closestComposed(this, 'ui-window') ?? document.body).append(view);
    requestAnimationFrame(() => view.present());
    this.#menuShown = true;
    return true;
  }

  private linkPressStart(e: PointerEvent, item: UITextItem) {
    if (e.button !== 0) return;
    const anchor = e.currentTarget as HTMLElement;
    const timer = setTimeout(() => { this.showLinkMenu(anchor, item); }, 500);
    const end = () => { clearTimeout(timer); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end); };
    window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
  }

  private runStyle(a: NSAttributes, top = 0): string {
    const f = a.font;
    return attributedRunStyle(a) + (top && f instanceof UIFont && f.pointSize === top ? ';line-height:inherit' : '');
  }

  private renderAttributed(s: NSAttributedString) {
    let offset = 0;
    return s.paragraphs().map((p) => {
      const style = [paragraphStrutCSS(p.runs), paragraphStyleCSS(p.paragraphStyle)].filter(Boolean).join(';');
      // Runs in the paragraph's largest font take the strut's pitch (lineHeight + leading) as their own line height: with the
      // font shorthand's rounded line height they add a second, shorter box whose half-leadings round differently.
      let top = 0;
      for (const r of p.runs) { const f = r.attributes.font; if (f instanceof UIFont && f.pointSize > top) top = f.pointSize; }
      // A hanging list marker that is an attachment (a checkbox): CSS can't size a tab after an atomic inline (its advance goes to the
      // far tab stop and wraps the item text), so the attachment's box spans the marker's hanging distance and its tab is dropped.
      const ps = p.paragraphStyle;
      const hanging = ps && ps.tabStops.some((t) => Math.abs(t.location - ps.headIndent) < 0.5) ? ps.headIndent - ps.firstLineHeadIndent : 0;
      const markerBox = hanging > 0 && p.runs[1]?.text === '\t';
      const runs = p.runs.map((r, i) => {
        if (markerBox && i === 1) { offset += r.text.length; return nothing; }
        const range = { location: offset, length: r.text.length };
        offset += r.text.length;
        const a = r.attributes;
        if (a.attachment) return this.renderAttachment(a, markerBox && i === 0 ? hanging : 0);
        // A text marker too: its box is the hanging distance, so the item text starts exactly at the head indent (no tab to round).
        if (markerBox && i === 0 && !a.link) return html`<span style="${this.runStyle(a, top)};display:inline-block;width:${hanging}px;text-indent:0">${r.text}</span>`;
        if (!a.link) return html`<span style=${this.runStyle(a, top)}>${lineSeparated(r.text)}</span>`;
        const item: UITextItem = { content: { kind: 'link', url: a.link }, range, text: r.text, link: a.link };
        // linkTextAttributes win over the run's own (UIKit draws links in the tint colour by default).
        const linkStyle = this.runStyle({ ...a, foregroundColor: undefined, ...(this.linkTextAttributes ?? {}) }, top);
        return html`<a href=${a.link} style=${linkStyle} @click=${(e: Event) => this.onLink(e, item)}
          @pointerdown=${(e: PointerEvent) => this.linkPressStart(e, item)}
          @contextmenu=${(e: MouseEvent) => { if (this.showLinkMenu(e.currentTarget as HTMLElement, item)) { e.preventDefault(); this.#menuShown = false; } }}>${lineSeparated(r.text)}</a>`;
      });
      offset += 1; // the newline
      return p.headingLevel
        ? html`<div class="p" role="heading" aria-level=${p.headingLevel} style=${style}>${runs}</div>`
        : html`<div class="p" style=${style}>${runs}</div>`;
    });
  }

  /** An NSTextAttachment: its image inline, sized to the line's font unless the attachment has bounds. */
  private renderAttachment(a: NSAttributes, boxWidth = 0) {
    const att = a.attachment!;
    // No bounds: a symbol image keeps its own size and sits on the baseline by its baselineOffsetFromBottom (TextKit's default for images
    // that carry a baseline); anything else takes the line's font.
    const symbol = att.image instanceof UIImage ? att.image : null;
    const baseline = symbol?.baselineOffsetFromBottom ?? null, own = symbol && baseline !== null ? symbol.size : null;
    const size = attachmentBoundsCSS(att.bounds) || (own?.width ? `width:${own.width}px;height:${own.height}px;vertical-align:${-baseline!}px;` : 'width:1.15em;height:1.15em;vertical-align:-0.2em;');
    return html`<ui-image-view .image=${att.image} role=${att.accessibilityLabel ? 'img' : 'presentation'} aria-label=${att.accessibilityLabel ?? ''}
      style="display:inline-flex;${size}${boxWidth ? `width:${boxWidth}px;justify-content:flex-start;` : ''}${a.font ? fontDeclarations(a.font) : ''}" text-style="body" symbol-scale="medium"></ui-image-view>`;
  }

  protected override render() {
    const inset = this.textContainerInset;
    // textContainer.lineFragmentPadding (5 pt by default) on both sides, as UITextView lays out text.
    const fragment = this.textContainer.lineFragmentPadding;
    // The adjusted content inset (bars over a scrolling text view) comes before the text container inset.
    const adjusted = this.adjustedContentInset;
    const padding = `padding:${inset.top + adjusted.top}px ${inset.right + fragment}px ${inset.bottom + adjusted.bottom}px ${inset.left + fragment}px;`
      + `scroll-padding-top:${adjusted.top}px;scroll-padding-bottom:${adjusted.bottom}px`;
    const font = this.font;
    // A text view's line fragment is lineHeight + font.leading (body 22), the last line included.
    const { lineHeight, leading } = lineMetrics(font, this.traitCollection);
    const pitch = leading ? `;line-height:${Math.round((lineHeight + leading) * 1000) / 1000}px` : '';
    const base = `${fontDeclarations(font)}${pitch};color:${cssColor(this.textColor, 'var(--ui-color-label)')};${this.textAlignment !== 'natural' ? `text-align:${this.textAlignment}` : ''}`;
    // TextKit puts a line fragment's leading below the glyphs; CSS splits it half above, so the text rides leading / 2 low.
    const lift = leading && !this.attributedText ? `;position:relative;top:${Math.round(-leading / 2 * 1000) / 1000}px` : '';
    if (this.isEditable) {
      // A non-scrolling text view is as tall as its text: one row before autoSize, not the textarea's default two.
      return html`<textarea part="text" style="${base};${padding}${lift}" rows=${this.isScrollEnabled ? nothing : 1} .value=${this.text} autocapitalize=${this.autocapitalizationType === 'allCharacters' ? 'characters' : this.autocapitalizationType}
        autocorrect=${this.autocorrectionType === 'no' ? 'off' : 'on'} spellcheck=${this.spellCheckingType === 'no' ? 'false' : 'true'}
        aria-label=${this.accessibilityLabel ?? nothing}
        @focus=${() => this.delegate?.textViewDidBeginEditing?.(this)}
        @blur=${() => this.delegate?.textViewDidEndEditing?.(this)}
        @pointerdown=${(e: Event) => { this.#tapStartsEditing = (this.renderRoot as ShadowRoot).activeElement !== e.currentTarget; }}
        @click=${(e: Event) => { if (this.#tapStartsEditing) snapCaretToWordBoundary(e.currentTarget as HTMLTextAreaElement); this.#tapStartsEditing = false; }}
        @contextmenu=${this.#onContextMenu}
        @input=${(e: Event) => { this.text = (e.target as HTMLTextAreaElement).value; this.autoSize(); if (!this.#replacing) this.delegate?.textViewDidChange?.(this); }}></textarea>`;
    }
    return html`<div class="text ${this.isSelectable ? '' : 'unselectable'}" part="text" style="${base};${padding}${lift}" @contextmenu=${this.#onContextMenu}>${this.attributedText ? this.renderAttributed(this.attributedText) : this.text || nothing}</div>`;
  }
}
define('ui-text-view', UITextView);
declare global { interface HTMLElementTagNameMap { 'ui-text-view': UITextView } }
