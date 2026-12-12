/**
 * <ui-bar-button-item> — UIBarButtonItem (UIBarButtonItem.h)
 *
 * system-item: any UIBarButtonItem.SystemItem (done, cancel, edit, save, add, flexibleSpace,
 * fixedSpace, compose, reply, action, organize, bookmarks, search, refresh, stop, camera,
 * trash, play, pause, rewind, fastForward, undo, redo, close).
 * item-style: plain | done (UIBarButtonItem.style — renamed, `style` is the CSS attribute).
 * Bar items use fixed 17 pt text and symbols at
 * SymbolConfiguration(pointSize: 17, scale: .large): body at the default text size, fixed like the bar.
 */
import { UIImage, toImage } from '../../foundation/image.js';
import { html, css, nothing, type PropertyValues } from 'lit';
import { UIControl } from '../../foundation/control.js';
import { define } from '../../foundation/view.js';
import { cssColor } from '../../foundation/color.js';
import { presentMenu, type UIMenu, type UIAction } from '../../foundation/menu.js';
import { sysFont, behaviors } from '../shared.js';
import '../atoms/image-view.js';
import '../../foundation/shape.js';

export type UIBarButtonSystemItem =
  | 'done' | 'cancel' | 'edit' | 'save' | 'add' | 'flexibleSpace' | 'fixedSpace' | 'compose' | 'reply'
  | 'action' | 'organize' | 'bookmarks' | 'search' | 'refresh' | 'stop' | 'camera' | 'trash' | 'play'
  | 'pause' | 'rewind' | 'fastForward' | 'undo' | 'redo' | 'pageCurl' | 'close' | 'writingTools';
export type UIBarButtonItemStyle = 'plain' | 'bordered' | 'done';

/** SystemItem → (localized title | SF Symbol, emphasized). EST symbol names pending probe (UIImage.description). */
export const systemItemContent: Record<UIBarButtonSystemItem, { title?: string; image?: string; done?: boolean }> = {
  done: { title: 'Done', done: true }, cancel: { title: 'Cancel' }, edit: { title: 'Edit' }, save: { title: 'Save', done: true },
  add: { image: 'plus' }, flexibleSpace: {}, fixedSpace: {}, compose: { image: 'square.and.pencil' },
  reply: { image: 'arrowshape.turn.up.left' }, action: { image: 'square.and.arrow.up' }, organize: { image: 'folder' },
  bookmarks: { image: 'book' }, search: { image: 'magnifyingglass' }, refresh: { image: 'arrow.clockwise' },
  stop: { image: 'xmark' }, camera: { image: 'camera' }, trash: { image: 'trash' }, play: { image: 'play.fill' },
  pause: { image: 'pause.fill' }, rewind: { image: 'backward.fill' }, fastForward: { image: 'forward.fill' },
  undo: { image: 'arrow.uturn.backward' }, redo: { image: 'arrow.uturn.forward' }, pageCurl: { image: 'book' },
  close: { image: 'xmark' }, writingTools: { image: 'apple.writing.tools' },
};

export class UIBarButtonItem extends UIControl {
  static override properties = {
    ...UIControl.properties,
    title: {},
    image: {},
    systemItem: { attribute: 'system-item' },
    itemStyle: { attribute: 'item-style' },
    width: { type: Number },
    menu: { attribute: false },
    changesSelectionAsPrimaryAction: { type: Boolean, attribute: 'changes-selection-as-primary-action' },
    isHidden: { type: Boolean, attribute: 'is-hidden' },
  };
  override title = '';
  image: string | UIImage | null = null;
  systemItem: UIBarButtonSystemItem | null = null;
  itemStyle: UIBarButtonItemStyle = 'plain';
  width = 0;
  menu: UIMenu | null = null;
  changesSelectionAsPrimaryAction = false;

  /** Swift's initializers as one options object: UIBarButtonItem(systemItem:primaryAction:menu:), (title:image:…). */
  constructor(init: { title?: string; image?: string | UIImage; systemItem?: UIBarButtonSystemItem; style?: UIBarButtonItemStyle; primaryAction?: UIAction; menu?: UIMenu; width?: number; customView?: HTMLElement } = {}) {
    super();
    if (init.customView !== undefined) this.customView = init.customView;
    if (init.title !== undefined) this.title = init.title;
    if (init.image !== undefined) this.image = init.image;
    if (init.systemItem !== undefined) this.systemItem = init.systemItem;
    if (init.style !== undefined) this.itemStyle = init.style;
    if (init.primaryAction !== undefined) this.primaryAction = init.primaryAction;
    if (init.menu !== undefined) this.menu = init.menu;
    this.addEventListener('pointerdown', this.#onPressStart);
    if (init.width !== undefined) this.width = init.width;
  }
  /**
   * UIBarButtonItem(customView:) / customView: a view shown in the bar in place of a title or image (a toolbar's status
   * label). The item is then not a button: the view takes its own taps and is read as itself.
   */
  get customView(): HTMLElement | null { return this.#customView; }
  set customView(view: HTMLElement | null) {
    this.#customView?.remove();
    this.#customView = view;
    if (view) this.append(view);
    this.requestUpdate();
  }
  #customView: HTMLElement | null = null;

  /** UIBarButtonItem.flexibleSpace() */
  static flexibleSpace() { return new UIBarButtonItem({ systemItem: 'flexibleSpace' }); }
  /** UIBarButtonItem.fixedSpace(_:) */
  static fixedSpace(width: number) { return new UIBarButtonItem({ systemItem: 'fixedSpace', width }); }

  get isSpace() { return this.systemItem === 'flexibleSpace' || this.systemItem === 'fixedSpace'; }
  /** True when the item shows a glyph and no title (navigation bars pad these on both sides). */
  get displaysImageOnly(): boolean {
    if (this.isSpace) return false;
    const { title, image } = this.content;
    return !!image && !title;
  }

  /**
   * What the item shows: its own title or image, else its system item's, else its primary action's image (or, with
   * no image, the action's title), as UIBarButtonItem(primaryAction:) shows the action.
   */
  private get content(): { title: string; image: string | UIImage | null } {
    const sys: { title?: string; image?: string } = this.systemItem ? systemItemContent[this.systemItem] : {};
    const action = this.primaryAction;
    const image = this.image ?? sys.image ?? action?.image ?? null;
    const title = this.title || sys.title || (image ? '' : action?.title ?? '');
    return { title, image };
  }

  static override styles = [UIControl.baseStyles, css`
    :host { display: inline-flex; align-items: center; justify-content: center; min-width: 0; height: 100%; outline: none; flex: none; }
    :host([space=flexible]) { flex: 1 1 0; }
    /* probe (nav-bar-groups-space): in a navigation bar a fixed space replaces the 8 pt between items, it does not add to them (a 24 pt space leaves 16 pt more than neighbours) */
    :host([space=fixed][slot=leading]), :host([space=fixed][slot=trailing]), :host([space=fixed][slot=center]),
    :host([space=fixed][slot=leading-items]), :host([space=fixed][slot=trailing-items]), :host([space=fixed][slot=center-items]) { margin-inline: calc(-1 * var(--ui-m-navigation-bar-inter-item-spacing)); }
    /* probe (nav-bar-items): in navigation bars an image item pads its glyph on both sides; text items don't */
    :host([image-only][slot=leading]), :host([image-only][slot=trailing]),
    :host([image-only][slot=leading-items]), :host([image-only][slot=trailing-items]),
    :host([image-only][slot=center]), :host([image-only][slot=center-items]) { padding-inline: var(--ui-m-bar-button-item-image-padding-h); }
    /* XCUITest frames (Projects, Pages parity): a title item in a navigation bar is its title plus 1.5 pt each side
       ("Edit" 29.33 → 32.33, "Done" 41.67 → 44.67). The outermost item at a bar's edge has an 8 pt edge-side padding,
       image or text ("New Project": 352…394 in UIKit); a title item there has no padding on its inner side when trailing ("Edit" 37.33,
       "Done" 49.67) and 3 pt when leading ("Cancel": 8…71.67). */
    :host(:not([image-only])[slot=leading-items]), :host(:not([image-only])[slot=trailing-items]),
    :host(:not([image-only])[slot=leading]), :host(:not([image-only])[slot=trailing]) { padding-inline: 1.5px; }
    /* probe (Backlog, Issue detail): a title item in the trailing group keeps all 3 pt of its padding after the title:
       "Select" (237.33, 51 wide) draws its ink 1.67 pt left of where 1.5 pt each side puts it */
    :host(:not([image-only])[slot=trailing-items]), :host(:not([image-only])[slot=trailing]) { padding-inline: 0 3px; }
    :host([image-only][bar-edge=trailing]) { padding-inline-end: 8px; }
    :host([bar-edge=trailing]:not([image-only])) { padding-inline: 0 8px; }
    :host([image-only][bar-edge=leading]) { padding-inline-start: 8px; }
    :host([bar-edge=leading]:not([image-only])) { padding-inline: 8px 3px; margin-inline-end: -1.5px; }
    .item { display: flex; align-items: center; justify-content: center; min-height: 44px; position: relative; color: var(--_fg); transition: opacity 0.15s linear; white-space: nowrap; }
    /* probe: image items are laid out at their natural width; the hit area extends beyond the glyph */
    .item.image::after { content: ''; position: absolute; inset: 0 -10px; }
    /* Fleet: a bar may ask for round icon buttons (--ui-bar-icon-size / --ui-bar-icon-fill), as the toolbar does */
    :host([image-only]) .item.image { width: var(--ui-bar-icon-width, var(--ui-bar-icon-size, auto)); height: var(--ui-bar-icon-size, auto); min-height: var(--ui-bar-icon-size, 44px); border-radius: 999px; background: var(--ui-bar-icon-fill, transparent); }
    /* Fleet: an icon button in a navigation bar is a neutral circle */
    :host([image-only][slot=leading]) .item.image, :host([image-only][slot=trailing]) .item.image,
    :host([image-only][slot=leading-items]) .item.image, :host([image-only][slot=trailing-items]) .item.image { width: 40px; height: 40px; min-height: 40px; border-radius: 50%; background: var(--ui-color-secondary-system-fill); }
    :host([highlighted]) .item { opacity: ${behaviors.systemButtonHighlightAlpha}; transition: none; }
    /* probe (nav-bar-items, nav-bar-back): a title item is as wide as its title in the semibold Done style
       ("Edit" 29.5 → 32.5), so switching styles doesn't move it; the title sits at the leading edge */
    .title { ${sysFont(17)} display: inline-flex; flex-direction: column; }
    .title::after { content: attr(data-title); ${sysFont(17, 'semibold')} height: 0; overflow: hidden; visibility: hidden; }
    /* in a navigation bar a title item is its own title's width plus the padding above, with no semibold reserve */
    :host([slot=leading-items]) .title::after, :host([slot=trailing-items]) .title::after,
    :host([slot=leading]) .title::after, :host([slot=trailing]) .title::after { display: none; }
    .title.done { ${sysFont(17, 'semibold')} }
    :host([selected]) .item { --_fg: #fff; }
    .sel { position: absolute; inset: 7px -6px; }
    :host(:focus-visible) .item { outline: 2px solid var(--ui-focus-ring, color-mix(in srgb, var(--ui-tint) 50%, transparent)); border-radius: 8px; }
  `];

  /**
   * UIBarButtonItem(primaryAction:menu:): with a primary action, a tap performs it and a long press shows the menu;
   * with only a menu, a tap shows it.
   */
  override sendActions(event: Parameters<UIControl['sendActions']>[0], detail?: unknown) {
    if (this.#menuShownByPress && (event === 'touchUpInside' || event === 'primaryActionTriggered')) {
      if (event === 'primaryActionTriggered') this.#menuShownByPress = false;
      return;
    }
    if (event === 'primaryActionTriggered' && this.menu && !this.primaryAction) presentMenu(this.menu, this);
    if (event === 'primaryActionTriggered' && this.changesSelectionAsPrimaryAction) this.isSelected = !this.isSelected;
    super.sendActions(event, detail);
  }

  #menuShownByPress = false;
  #onPressStart = (e: PointerEvent) => {
    if (e.button !== 0 || !this.menu || !this.primaryAction) return;
    const x0 = e.clientX, y0 = e.clientY;
    const timer = setTimeout(() => { this.#menuShownByPress = true; presentMenu(this.menu!, this); }, 500);
    const end = () => { clearTimeout(timer); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end); window.removeEventListener('pointermove', move); };
    const move = (ev: PointerEvent) => { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > 10) end(); };
    window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end); window.addEventListener('pointermove', move);
  };

  protected override updated(changed: PropertyValues) {
    super.updated(changed);
    if (this.systemItem === 'flexibleSpace') this.setAttribute('space', 'flexible');
    else if (this.systemItem === 'fixedSpace') this.setAttribute('space', 'fixed');
    else this.removeAttribute('space');
    this.style.display = this.isHidden ? 'none' : '';
    if (!this.isSpace && !this.#customView) this.setAttribute('role', 'button'); else this.removeAttribute('role');
    if (this.#customView) this.removeAttribute('tabindex');
    this.toggleAttribute('image-only', this.displaysImageOnly);
    if (this.systemItem === 'fixedSpace') this.style.width = `${this.width}px`;
    this.#alignGlyph();
  }

  /**
   * A bar sits a symbol by its baseline, not at the centre of its image box: the symbol's baselineOffsetFromBottom
   * (here at 17 pt, large) lands 6 pt below the item's centre once the image is centred. Measured on the probe
   * (nav-bar-items): the share glyph (baseline 7.33, 29.67 pt tall) draws 1.67 pt above where a centred image would,
   * plus (baseline 4.67, 21.67 pt) 0.2 pt; 6 pt is the constant that fits both.
   */
    #alignGlyph() {
    const iv = this.shadowRoot?.querySelector('ui-image-view');
    if (!iv) return;
    void iv.updateComplete.then(() => {
      const img = toImage(iv.image)?.resolved(iv.traitCollection);
      const r = img?.systemName ? UIImage.renderSymbol(img.systemName, iv.symbolConfiguration, iv.traitCollection.displayScale, iv.traitCollection.isRTL) : null;
      if (!r) { iv.style.translate = ''; return; }
      const t = 6 + r.baseline - r.height / 2;
      iv.style.translate = '';
      const scale = iv.traitCollection.displayScale || 1;
      const top = iv.getBoundingClientRect().top;
      const snapped = Math.round((top + t) * scale) / scale - top;
      iv.style.translate = `0 ${snapped.toFixed(3)}px`;
    });
  }

  protected override render() {
    if (this.isSpace) return nothing;
    const sys = this.systemItem ? systemItemContent[this.systemItem] : {};
    const { title, image } = this.content;
    const done = this.itemStyle === 'done' || sys.done;
    const fg = this.effectivelyEnabled ? (this.tintColor ? cssColor(this.tintColor) : 'var(--ui-tint)') : (this.traitCollection.isDark ? 'rgba(235,235,245,0.196)' : 'var(--ui-color-tertiary-label)'); // probe (Backlog edit toolbar): a disabled item is 46,46,46 over black in dark, 0.2 not tertiaryLabel's 0.3
    const showImage = image && !title;
    return html`<span class="item ${showImage ? 'image' : ''}" part="item" style="--_fg:${fg};${this.width && !this.isSpace ? `width:${this.width}px` : ''}">
      ${this.isSelected ? html`<ui-shape class="sel" radius="8" fill=${fg}></ui-shape>` : nothing}
      ${showImage ? html`<ui-image-view .image=${image} point-size="17" symbol-scale="large" tint-color=${this.isSelected ? '#fff' : fg}></ui-image-view>` : nothing}
      ${title ? html`<span class="title ${done ? 'done' : ''}" part="title" data-title=${title}>${title}</span>` : nothing}<slot></slot></span>`;
  }
}
define('ui-bar-button-item', UIBarButtonItem);
declare global { interface HTMLElementTagNameMap { 'ui-bar-button-item': UIBarButtonItem } }
