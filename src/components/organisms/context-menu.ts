/**
 * <ui-context-menu> — the presentation UIContextMenuInteraction shows: a blurred, dimmed backdrop, the preview from
 * the configuration's previewProvider (or, without one, the source stays where it is, highlighted), and the
 * actionProvider's menu attached below the preview or source. Tapping the preview commits (onCommit, then the
 * animator's completions run after dismissal). Usually created by a collection view on long-press or right-click.
 */
import { html, css, nothing } from 'lit';
import { define, closestComposed } from '../../foundation/view.js';
import { presentMenu, UIContextMenuInteractionCommitAnimator, type UIContextMenuConfiguration, type UIMenu } from '../../foundation/menu.js';
import { UIPresentedView } from './presentation.js';

/** Whether a menu has a submenu row (looking through inline groups). */
const hasSubmenu = (m: UIMenu): boolean => m.children.some((c) => c.kind === 'menu' && (c.displaysInline ? hasSubmenu(c) : true));

export class UIContextMenuView extends UIPresentedView {
  protected override get dismissesOnEscape() { return true; }
  static override properties = {
    ...UIPresentedView.properties,
    configuration: { attribute: false },
    source: { attribute: false },
    previewFrame: { state: true },
    sourceHole: { state: true },
  };
  configuration: UIContextMenuConfiguration | null = null;
  source: HTMLElement | null = null;
  /** Called when the preview is tapped (willPerformPreviewActionForMenuWith). */
  onCommit: ((animator: UIContextMenuInteractionCommitAnimator) => void) | null = null;
  previewFrame: { left: number; top: number; width: number; height: number } | null = null;
  /** Without a preview the source stays sharp: the backdrop leaves a hole over it (UIKit's targeted preview). */
  sourceHole: { x: number; y: number; w: number; h: number; W: number; H: number } | null = null;
  private preview: HTMLElement | null = null;
  /** Regular width: the preview's own size inside the previewFrame container. */
  private previewBox: { width: number; height: number } | null = null;
  private menuEl: HTMLElement | null = null;
  private committing: UIContextMenuInteractionCommitAnimator | null = null;

  static override styles = [UIPresentedView.baseStyles, UIPresentedView.presentationStyles, css`
    /* simulator shots: under the blur, light content dims to about 0.81 with a faint blue (242 → 195, 195, 203); dark
       content gains a faint violet (black → 5, 4, 9; 41 → 37). */
    .backdrop { position: absolute; inset: 0; background: rgba(0, 0, 16, 0.19); -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px);
      opacity: 0; transition: opacity 0.25s ease; }
    :host([dark]) .backdrop { background: rgba(23, 18, 41, 0.22); }
    :host([phase=shown]) .backdrop { opacity: 1; }
    .preview { position: absolute; border-radius: 13px; overflow: hidden; background: var(--ui-color-system-background);
      box-shadow: 0 10px 40px rgba(0,0,0,0.2); transform: scale(0.9); opacity: 0; transition: transform 0.3s cubic-bezier(0.2, 0.8, 0.2, 1), opacity 0.2s;
      --ui-safe-area-top: 0px; --ui-safe-area-bottom: 0px; --ui-m-navigation-bar-top: 0px; }
    :host([phase=shown]) .preview { transform: scale(1); opacity: 1; }
    .anchor { position: absolute; pointer-events: none; visibility: hidden; }
  `];

  override present() {
    const cfg = this.configuration;
    const win = closestComposed(this, 'ui-window') as HTMLElement | null;
    const winRect = win?.getBoundingClientRect() ?? new DOMRect(0, 0, innerWidth, innerHeight);
    const src = this.source?.getBoundingClientRect();
    this.preview = cfg?.previewProvider?.() ?? null;
    if (this.preview && src) {
      // Preview at the source's position, as wide as fits, leaving room for the menu below.
      const frame = (width: number, height: number) => {
        // Regular width (iPad): the preview is centred on the source both ways, with no clamping to the window
        // (XCUITest, iPad Pro 13": a backlog row's preview top is -98.5, a board card's left is -130).
        if (this.regular) {
          const centred = src.top - winRect.top + src.height / 2 - height / 2;
          // The menu starts 150 pt below the container's top and stays 20 pt below the top safe area (XCUITest, iPad Pro 13":
          // search row menu at 44 = 24 + 20, the whole preview shifted down to keep it); inline links hang the menu off the bottom.
          const safeTop = parseFloat(getComputedStyle(this).getPropertyValue('--ui-safe-area-top')) || 0;
          const top = src.height < 44 ? centred : Math.max(centred, safeTop + 20 - 150);
          return { left: src.left - winRect.left + src.width / 2 - width / 2, top, width, height };
        }
        const left = (winRect.width - width) / 2;
        // Centred vertically on the source, whether a row, a card or an inline text link (XCUITest: search row 234.5 vs
        // preview centre 234.67; board card 203 vs 202.8; page link 355.3 vs 355.2); fitPreviewAndMenu lifts it
        // when the menu below doesn't fit above the bottom safe area.
        const top = Math.max(8, src.top - winRect.top + src.height / 2 - height / 2);
        return { left, top, width, height };
      };
      const defaultWidth = Math.min(winRect.width - 32, 400), defaultHeight = Math.min(winRect.height * 0.42, 440);
      // The preview controller loads in its container, presented and with a provisional frame that renders the slot,
      // so viewDidLoad can measure its content; then its preferredContentSize sizes the preview.
      this.previewFrame = frame(defaultWidth, defaultHeight);
      super.present();
      this.performUpdate();
      this.preview.slot = 'preview';
      this.append(this.preview);
      const preferred = (this.preview as HTMLElement & { preferredContentSize?: { width: number; height: number } }).preferredContentSize;
      if (this.regular && preferred?.width) {
        // Regular width (XCUITest, iPad Pro 13"): the preview is its preferredContentSize, unscaled, centred in a 640 pt
        // wide container that is 150 pt taller above and below it (the container is what the menu hangs off).
        this.previewBox = { width: preferred.width, height: preferred.height || defaultHeight };
        this.previewFrame = frame(Math.min(winRect.width - 16, 640), this.previewBox.height + 300);
      } else this.previewFrame = frame(this.regular ? Math.min(winRect.width - 16, 640) : Math.min(winRect.width - 16, preferred?.width || defaultWidth), Math.min(winRect.height - 120, preferred?.height || defaultHeight));
    } else if (src) {
      this.sourceHole = { x: src.left - winRect.left, y: src.top - winRect.top, w: src.width, h: src.height, W: winRect.width, H: winRect.height };
    }
    if (!this.isPresented) super.present();
    requestAnimationFrame(() => requestAnimationFrame(() => this.showMenu()));
  }

  /** Regular width (iPad): rows, cards and inline links each have their own rule. */
  private get regular() { return this.traitCollection.horizontalSizeClass === 'regular'; }
  private get inlineLink() { return (this.source?.getBoundingClientRect().height ?? 99) < 44; }

  private showMenu() {
    const srcHeight = this.source?.getBoundingClientRect().height ?? 99;
    const inlineSource = srcHeight < 44;
    const menu = this.configuration?.actionProvider?.([]) ?? null;
    // The menu hangs off the preview's final frame (.anchor), not the preview itself while it scales in.
    const anchor = (this.preview ? this.renderRoot.querySelector('.anchor') : this.source) as HTMLElement | null;
    if (!menu || !anchor) { if (!this.preview) this.dismiss(); return; }
    // The preview (or the source, without one) stays opaque: only menu buttons dim their control.
    // simulator shots (iPhone): the menu sits 16 pt below the preview. Without one, UIKit lifts a row to the preview
    // scale (about 1.07: a 346 x 46.33 row lifts to 370 x 49.67) and the menu sits 16 pt below the lifted row. iPad Pro 13" (XCUITest):
    // the gap below a row is 20.97 under a 46.52 pt row and 22.95 under a 61.53 pt one, about 16 + 0.11 x height.
    const el = presentMenu(menu, anchor, { preferredEdge: 'bottom', dismissesOnOutsideTap: false, dimsSource: false, spacing: this.preview ? 16 : inlineSource ? 0.5 : 16 + srcHeight * (this.regular ? 0.11 : 0.035),
      alignment: this.menuAlignment(), frame: this.preview && this.regular ? this.regularMenuFrame() : undefined });
    if (!el) return;
    this.menuEl = el;
    el.addEventListener('didDismiss', () => this.dismiss(), { once: true });
    // UIKit lifts the preview so the preview and the menu below it fit between the safe areas.
    requestAnimationFrame(() => { void this.fitPreviewAndMenu(el); });
  }

  /**
   * Which edge of the preview (or the source, without one) the menu lines up with, from where the source sits in the
   * window. XCUITest frames (Projects parity, iPhone): under a source inset from both edges and centred (inset-grouped
   * rows, board cards) the menu is centred; otherwise it is flush with the leading edge: under plain full-width rows,
   * and under a link left of centre in text (136…192 pt of 402). The trailing side and the 16 pt tolerance are EST.
   */
  private menuAlignment(): 'leading' | 'center' | 'trailing' {
    const src = this.source?.getBoundingClientRect();
    const win = (closestComposed(this, 'ui-window') as HTMLElement | null)?.getBoundingClientRect();
    if (!src || !win) return 'center';
    const rtl = getComputedStyle(this).direction === 'rtl';
    const startGap = rtl ? win.right - src.right : src.left - win.left, endGap = rtl ? src.left - win.left : win.right - src.right;
    if (startGap >= 1 && endGap >= 1 && Math.abs(startGap - endGap) <= 16) return 'center';
    return endGap < startGap ? 'trailing' : 'leading';
  }

  /**
   * Regular width (XCUITest, iPad Pro 13", every preview state): the menu is 262 pt wide, centred (within 1 pt) on the
   * preview's trailing edge and starts 150 pt below the preview's top. It overlaps the preview and is never lifted.
   */
  private regularMenuFrame() {
    const f = this.previewFrame!;
    const win = (closestComposed(this, 'ui-window') as HTMLElement | null)?.getBoundingClientRect() ?? new DOMRect(0, 0, innerWidth, innerHeight);
    if (this.inlineLink && this.previewBox) {
      // An inline link (XCUITest, iPad Pro 13": issue detail and page link previews): the preview is centred on the link;
      // the menu's bottom is flush with the 640 x (h + 300) container's bottom, as the XCUITest image frame shows (first item 130 pt above it) and it is
      // 250 pt wide, reaching 170 pt from the link's centre toward the nearer window edge and 80 pt
      // the other way. Two states: the link left of the window's centre extends left, right of it extends right.
      const src = this.source!.getBoundingClientRect();
      const cx = src.left + src.width / 2 - win.left;
      const left = cx < win.width / 2 ? cx - 170 : cx - 80;
      const bottom = f.top + f.height;
      return { left: win.left + left, top: win.top + bottom - 130, width: 250 };
    }
    const rtl = getComputedStyle(this).direction === 'rtl';
    // XCUITest: 262 pt wide with submenu rows (Status, Priority), 250 pt without (the pages menu); the leading edge is
    // 130 pt inside the container's trailing edge either way.
    const menu = this.configuration?.actionProvider?.([]) ?? null;
    const w = menu && hasSubmenu(menu) ? 262 : 250, edge = rtl ? f.left : f.left + f.width;
    return { left: win.left + edge - 130, top: win.top + f.top + 150, width: w };
  }

  private async fitPreviewAndMenu(menuEl: HTMLElement) {
    if (this.regular) return;
    const f = this.previewFrame;
    const panel = menuEl.shadowRoot?.querySelector('.panel') as HTMLElement | null;
    if (!this.preview || !f || !panel) return;
    const style = getComputedStyle(this);
    const safeTop = parseFloat(style.getPropertyValue('--ui-safe-area-top')) || 0;
    const safeBottom = parseFloat(style.getPropertyValue('--ui-safe-area-bottom')) || 0;
    // simulator shots (iPhone): the menu ends 20 pt above the bottom safe area (139 pt above the window's bottom edge
    // under an inline link, EST), 16 pt below the lifted preview.
    const inline = (this.source?.getBoundingClientRect().height ?? 99) < 44;
    const used = f.top + f.height + 16 + panel.offsetHeight - this.offsetHeight;
    // A menu taller than about 450 pt (backlog: 10 rows) that no longer clears the safe area under its preview is pinned to the window's bottom edge, over the home
    // indicator (simulator shot: its bottom is 2 pt short of the window; board's 10 rows sit high and aren't pinned), with the preview 16 pt above it.
    const fitsClear = used + 20 + safeBottom;
    const pinned = !inline && panel.offsetHeight > 450 && fitsClear > -10;
    const overflow = pinned ? used + 2 : used + (inline ? 139 : 20 + safeBottom);
    if (!pinned && overflow <= 0) return;
    this.previewFrame = { ...f, top: Math.max(safeTop + 8, f.top - overflow) };
    await this.updateComplete;
    (menuEl as HTMLElement & { requestUpdate(): void }).requestUpdate();
  }

  private commit() {
    if (!this.onCommit) return;
    this.committing = new UIContextMenuInteractionCommitAnimator(this.preview);
    this.onCommit(this.committing);
    (this.menuEl as (HTMLElement & { dismiss(): void }) | null)?.dismiss();
    this.dismiss();
  }

  override dismiss() {
    if (!this.isPresented) return;
    super.dismiss();
    const animator = this.committing;
    setTimeout(() => { animator?.runCompletions(); this.remove(); }, 300);
  }

  private previewStyle(f: { left: number; top: number; width: number; height: number }) {
    const b = this.regular ? this.previewBox : null;
    return b ? `left:${f.left + (f.width - b.width) / 2}px;top:${f.top + (f.height - b.height) / 2}px;width:${b.width}px;height:${b.height}px`
      : `left:${f.left}px;top:${f.top}px;width:${f.width}px;height:${f.height}px`;
  }

  protected override render() {
    this.toggleAttribute('dark', this.traitCollection.isDark);
    const f = this.previewFrame;
    const h = this.sourceHole;
    const hole = h ? `clip-path:path(evenodd, 'M0 0H${h.W}V${h.H}H0Z M${h.x} ${h.y}h${h.w}v${h.h}h${-h.w}Z')` : '';
    return html`<div class="backdrop" style=${hole} @pointerdown=${() => { (this.menuEl as (HTMLElement & { dismiss(): void }) | null)?.dismiss(); this.dismiss(); }}></div>
      ${this.preview && f ? html`<div class="anchor" style="left:${f.left}px;top:${f.top}px;width:${f.width}px;height:${f.height}px"></div>` : nothing}
      ${this.preview && f ? html`<div class="preview" part="preview" style=${this.previewStyle(f)}
          @click=${() => this.commit()}><slot name="preview"></slot></div>` : nothing}`;
  }
}
define('ui-context-menu', UIContextMenuView);
declare global { interface HTMLElementTagNameMap { 'ui-context-menu': UIContextMenuView } }
