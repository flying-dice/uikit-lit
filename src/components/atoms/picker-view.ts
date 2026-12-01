/**
 * <ui-picker-view> — UIPickerView (UIPickerView.h): spinning wheels, one per component.
 *
 * dataSource · delegate · numberOfComponents · numberOfRows(inComponent) · selectedRow(inComponent) ·
 * selectRow(_:inComponent:animated:) · reloadAllComponents() · reloadComponent(_:) · rowSize(forComponent:).
 * The wheels snap to rows; the row in the selection band is the selection and the delegate's didSelectRow runs when it changes.
 * Logic lives in foundation/picker-model.ts.
 */
import { html, css } from 'lit';
import { UIView, define } from '../../foundation/view.js';
import { sysFont } from '../shared.js';
import { UIPickerViewModel, pickerMetrics, pickerRowForOffset, pickerOffsetForRow, wheelRowStyle, type UIPickerViewDataSource, type UIPickerViewDelegate } from '../../foundation/picker-model.js';

export class UIPickerView extends UIView {
  static override properties = { ...UIView.properties, version: { state: true } };
  version = 0;
  readonly model = new UIPickerViewModel();
  #settle = new Map<number, ReturnType<typeof setTimeout>>();

  get dataSource(): UIPickerViewDataSource | null { return this.model.dataSource; }
  set dataSource(v: UIPickerViewDataSource | null) { this.model.dataSource = v; this.reloadAllComponents(); }
  get delegate(): UIPickerViewDelegate | null { return this.model.delegate; }
  set delegate(v: UIPickerViewDelegate | null) { this.model.delegate = v; this.reloadAllComponents(); }
  get numberOfComponents() { return this.model.numberOfComponents; }
  numberOfRows(inComponent: number) { return this.model.numberOfRows(inComponent); }
  selectedRow(inComponent: number) { return this.model.selectedRow(inComponent); }
  rowSize(forComponent: number) { return { width: this.clientWidth / Math.max(1, this.numberOfComponents), height: this.model.rowSize(forComponent) }; }

  /** selectRow(_:inComponent:animated:) */
  selectRow(row: number, inComponent: number, animated = false) {
    this.model.selectRow(row, inComponent);
    this.updateComplete.then(() => this.#scrollTo(inComponent, animated));
  }
  reloadAllComponents() { this.model.reloadAllComponents(); this.version++; this.updateComplete.then(() => this.#syncAll()); }
  reloadComponent(component: number) { this.model.reloadComponent(component); this.version++; this.updateComplete.then(() => this.#scrollTo(component, false)); }

  static override styles = [UIView.baseStyles, css`
    :host { display: flex; position: relative; box-sizing: border-box; padding-inline: 7px; /* measured: two wheels of 153 pt in 320 pt */ height: ${pickerMetrics.height}px; overflow: hidden; contain: layout paint; }
    .band { position: absolute; inset-inline: 9px; top: ${(pickerMetrics.height - 34) / 2}px; height: 34px; border-radius: 8px; background: var(--ui-color-quaternary-system-fill); pointer-events: none; }
    .wheel { flex: 1 1 0; overflow-y: scroll; scroll-snap-type: y mandatory; scrollbar-width: none; overscroll-behavior: contain; -webkit-overflow-scrolling: touch; position: relative; }
    .wheel::-webkit-scrollbar { display: none; }
    .rows { padding-block: ${(pickerMetrics.height - pickerMetrics.rowHeight) / 2}px; }
    .row { height: ${pickerMetrics.rowHeight}px; display: flex; align-items: center; justify-content: center; scroll-snap-align: center; ${sysFont(23.5)}; color: var(--ui-color-label); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; padding-inline: 8px; box-sizing: border-box; }
  `];

  #wheels(): HTMLElement[] { return [...(this.renderRoot?.querySelectorAll('.wheel') ?? [])] as HTMLElement[]; }
  #scrollTo(c: number, animated: boolean) {
    const w = this.#wheels()[c];
    if (w) w.scrollTo({ top: pickerOffsetForRow(this.model.selectedRow(c), this.model.rowSize(c)), behavior: animated ? 'smooth' : 'instant' });
    this.#style(c);
  }
  #syncAll() { for (let c = 0; c < this.numberOfComponents; c++) this.#scrollTo(c, false); }
  /** The wheel's curvature: rows shrink and fade away from the band. */
  #style(c: number) {
    const w = this.#wheels()[c];
    if (!w) return;
    const rh = this.model.rowSize(c);
    // The cylinder's vanishing point is the picker's horizontal centre: squashed rows converge on it, not on their own wheel's centre.
    const wheelMid = w.offsetLeft + w.offsetWidth / 2;
    const ox = this.clientWidth / 2 - wheelMid;
    const centre = w.scrollTop / rh;
    w.querySelectorAll<HTMLElement>('.row').forEach((el, i) => {
      const s = wheelRowStyle(i - centre, rh);
      el.style.transformOrigin = `calc(50% + ${ox}px) 50%`;
      el.style.transform = `translateY(${s.dy}px) scale(${s.scaleX}, ${s.scale})`;
      el.style.opacity = String(s.opacity);
    });
  }
  #onScroll(c: number, e: Event) {
    this.#style(c);
    clearTimeout(this.#settle.get(c));
    const w = e.currentTarget as HTMLElement;
    this.#settle.set(c, setTimeout(() => {
      const row = pickerRowForOffset(w.scrollTop, this.model.rowSize(c), this.numberOfRows(c));
      if (this.model.userSelected(row, c)) this.dispatchEvent(new CustomEvent('didSelectRow', { detail: { row, component: c }, bubbles: true, composed: true }));
    }, 90));
  }

  protected override firstUpdated() { this.#syncAll(); }
  protected override render() {
    const n = this.numberOfComponents;
    return html`<div class="band"></div>${Array.from({ length: n }, (_, c) => {
      const w = this.model.delegate?.widthForComponent?.(c);
      return html`<div class="wheel" role="listbox" style=${w ? `flex:0 0 ${w}px` : ''} @scroll=${(e: Event) => this.#onScroll(c, e)}><div class="rows">${Array.from({ length: this.numberOfRows(c) }, (_, r) =>
        html`<div class="row" role="option" aria-selected=${r === this.selectedRow(c)}>${this.model.titleForRow(r, c)}</div>`)}</div></div>`;
    })}`;
  }
}
define('ui-picker-view', UIPickerView);
declare global { interface HTMLElementTagNameMap { 'ui-picker-view': UIPickerView } }
