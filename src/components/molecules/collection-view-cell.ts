/**
 * <ui-collection-view-cell> — UICollectionViewCell (UICollectionViewCell.h): a cell for compositional layouts.
 * Content comes from a contentConfiguration (UIContentConfiguration → makeContentView()), or from subviews added to
 * the cell (its light DOM is its contentView); the background from a backgroundConfiguration. Subclass it for custom
 * cells (register the subclass's tag in a CellRegistration).
 *
 *   class IssueCardConfiguration implements UIContentConfiguration {
 *     constructor(readonly issue: Issue) {}
 *     makeContentView() { return new IssueCardContentView(this); }
 *     updated(state: UICellConfigurationState) { return this; }
 *   }
 *   cell.contentConfiguration = new IssueCardConfiguration(issue);
 *   cell.backgroundConfiguration = UIBackgroundConfiguration.listCell();
 */
import { html, css, nothing } from 'lit';
import { UIView, define } from '../../foundation/view.js';
import { cssColor } from '../../foundation/color.js';
import '../../foundation/shape.js';

/** UICellConfigurationState (the parts content and background configurations react to). */
export interface UICellConfigurationState { isSelected: boolean; isHighlighted: boolean; isEditing: boolean }

/** UIContentConfiguration protocol. */
export interface UIContentConfiguration {
  makeContentView(): HTMLElement & UIContentView;
  updated?(state: UICellConfigurationState): UIContentConfiguration;
}

/** UIContentView protocol: a view that renders a content configuration (assigning updates it in place). */
export interface UIContentView { configuration: UIContentConfiguration }

/** UIBackgroundConfiguration */
export class UIBackgroundConfiguration {
  backgroundColor: string | null = null;
  cornerRadius = 0;
  strokeColor: string | null = null;
  strokeWidth = 0;
  /** Inset from the cell's edges (backgroundInsets). */
  backgroundInsets = { top: 0, leading: 0, bottom: 0, trailing: 0 };

  /** iOS 18 `.listCell()`: the list's cell background, here secondarySystemGroupedBackground. */
  static listCell() { const c = new UIBackgroundConfiguration(); c.backgroundColor = 'secondarySystemGroupedBackground'; return c; }
  static listGroupedCell() { return UIBackgroundConfiguration.listCell(); }
  static listPlainCell() { const c = new UIBackgroundConfiguration(); c.backgroundColor = 'systemBackground'; return c; }
  static clear() { return new UIBackgroundConfiguration(); }

  copy() {
    const c = new UIBackgroundConfiguration();
    Object.assign(c, this, { backgroundInsets: { ...this.backgroundInsets } });
    return c;
  }
}

export class UICollectionViewCell extends UIView {
  static override properties = {
    ...UIView.properties,
    isSelected: { type: Boolean, attribute: 'selected', reflect: true },
    isHighlighted: { type: Boolean, attribute: 'highlighted', reflect: true },
    backgroundConfiguration: { attribute: false },
  };
  isSelected = false;
  isHighlighted = false;
  backgroundConfiguration: UIBackgroundConfiguration | null = null;
  #contentConfiguration: UIContentConfiguration | null = null;
  #contentView: (HTMLElement & UIContentView) | null = null;

  static override styles = [UIView.baseStyles, css`
    :host { display: block; position: relative; box-sizing: border-box; cursor: default; user-select: none; -webkit-user-select: none; }
    .bg { position: absolute; z-index: 0; pointer-events: none; }
    .content { position: relative; z-index: 1; height: 100%; }
    :host([highlighted]) .content { opacity: 0.85; }
  `];

  constructor() {
    super();
    this.addEventListener('click', () => this.activate());
    this.addEventListener('pointerdown', this.onDown);
    this.addEventListener('contextmenu', (e) => { if (this.requestContextMenu({ x: e.clientX, y: e.clientY })) e.preventDefault(); });
  }

  /** UICollectionViewCell.contentView: subviews of a custom cell go here (the cell's own light DOM). */
  get contentView(): HTMLElement { return this; }

  /** UICollectionViewCell.configurationState */
  get configurationState(): UICellConfigurationState { return { isSelected: this.isSelected, isHighlighted: this.isHighlighted, isEditing: false }; }

  get contentConfiguration(): UIContentConfiguration | null { return this.#contentConfiguration; }
  set contentConfiguration(c: UIContentConfiguration | null) {
    this.#contentConfiguration = c;
    const resolved = c?.updated?.(this.configurationState) ?? c;
    if (!resolved) { this.#contentView?.remove(); this.#contentView = null; return; }
    // Reuse the content view when it renders the same kind of configuration (UIContentView.configuration = …).
    if (this.#contentView && this.#contentView.configuration?.constructor === resolved.constructor) {
      this.#contentView.configuration = resolved;
    } else {
      this.#contentView?.remove();
      this.#contentView = resolved.makeContentView();
      this.append(this.#contentView);
    }
  }

  private onDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    this.isHighlighted = true;
    const list = this.closest('ui-collection-view') as (HTMLElement & { canBeginDrag?(c: HTMLElement): boolean; beginDrag?(c: HTMLElement, e: PointerEvent): boolean }) | null;
    const draggable = !!list?.canBeginDrag?.(this);
    const mouse = e.pointerType === 'mouse';
    let lifted = false;
    // Long press: lifts a draggable cell (move to drag, release for the menu), otherwise opens the context menu.
    const press = setTimeout(() => {
      if (!this.isHighlighted) return;
      if (draggable && !mouse) { lifted = true; return; }
      if (this.requestContextMenu(null)) { this.isHighlighted = false; this.suppressClick = true; }
    }, 500);
    const cleanup = () => { clearTimeout(press); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', cancel); window.removeEventListener('pointermove', moved); };
    const up = () => {
      cleanup();
      this.isHighlighted = false;
      if (lifted) { this.suppressClick = true; this.requestContextMenu(null); }
    };
    const cancel = () => { cleanup(); this.isHighlighted = false; };
    const moved = (ev: PointerEvent) => {
      const d = Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY);
      if (d > 10) clearTimeout(press);
      if (draggable && (mouse || lifted) && d > 6) {
        cleanup();
        this.isHighlighted = false;
        if (list?.beginDrag?.(this, e)) this.suppressClick = true;
      } else if (d > 10 && !draggable) { this.isHighlighted = false; }
    };
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('pointermove', moved);
  };
  private suppressClick = false;

  private activate() {
    if (this.suppressClick) { this.suppressClick = false; return; }
    this.isSelected = true;
    this.dispatchEvent(new CustomEvent('didSelectItem', { bubbles: true, composed: true, detail: { cell: this } }));
  }

  private requestContextMenu(point: { x: number; y: number } | null): boolean {
    const list = this.closest('ui-collection-view') as (HTMLElement & { presentContextMenu?(c: HTMLElement, p: { x: number; y: number } | null): boolean }) | null;
    return list?.presentContextMenu?.(this, point) ?? false;
  }

  protected override render() {
    const b = this.backgroundConfiguration;
    const bg = b && (b.backgroundColor || b.strokeColor) ? html`<ui-shape class="bg" part="background" .radius=${b.cornerRadius}
        fill=${cssColor(b.backgroundColor, 'transparent')} stroke=${b.strokeColor ? cssColor(b.strokeColor) : 'transparent'} stroke-width=${b.strokeWidth}
        style="inset:${b.backgroundInsets.top}px ${b.backgroundInsets.trailing}px ${b.backgroundInsets.bottom}px ${b.backgroundInsets.leading}px"></ui-shape>` : nothing;
    return html`${bg}<div class="content" part="content"><slot></slot></div>`;
  }
}
define('ui-collection-view-cell', UICollectionViewCell);
declare global { interface HTMLElementTagNameMap { 'ui-collection-view-cell': UICollectionViewCell } }
