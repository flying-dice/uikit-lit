/**
 * <ui-calendar-view> — UICalendarView (UICalendarView.h): a standalone month calendar with selection and decorations.
 *
 * It is the inline calendar of <ui-date-picker> (card 056; geometry measured from UIKit's frames), reused as a subclass, with
 * UICalendarView's API on top:
 *   selectionBehavior = new UICalendarSelectionSingleDate(delegate) | new UICalendarSelectionMultiDate(delegate) | null
 *   availableDateRange · visibleDateComponents · decorationFor(dateComponents) → UICalendarViewDecoration | null
 *   reloadDecorations(forDateComponents:)
 * Logic: foundation/calendar-selection.ts.
 */
import { css, type PropertyValues } from 'lit';
import { UIDatePicker } from './date-picker.js';
import { define } from '../../foundation/view.js';
import type { DateComponents } from '../../foundation/calendar.js';
import { UICalendarSelectionSingleDate, UICalendarSelectionMultiDate, DateInterval, dateFromDC, type UICalendarViewDecoration } from '../../foundation/calendar-selection.js';

export class UICalendarView extends UIDatePicker {
  static override properties = { ...UIDatePicker.properties, selectionBehavior: { attribute: false }, availableDateRange: { attribute: false }, decorationFor: { attribute: false }, decorationsVersion: { state: true } };
  selectionBehavior: UICalendarSelectionSingleDate | UICalendarSelectionMultiDate | null = null;
  availableDateRange: DateInterval | null = null;
  decorationFor: ((date: DateComponents) => UICalendarViewDecoration | null) | null = null;
  decorationsVersion = 0;

  constructor() { super(); this.preferredDatePickerStyle = 'inline'; }

  /** visibleDateComponents: the month on screen. */
  get visibleDateComponents(): DateComponents { return { year: this.shownMonth.getFullYear(), month: this.shownMonth.getMonth() + 1 }; }
  /** Applied after the date picker has followed `date`, so a month set before the first render is not overridden by it. */
  #pendingVisible: DateComponents | null = null;
  set visibleDateComponents(c: DateComponents) { this.#pendingVisible = c; this.shownMonth = new Date(c.year ?? 1970, (c.month ?? 1) - 1, 1); this.requestUpdate(); }
  setVisibleDateComponents(c: DateComponents, _animated = false) { this.visibleDateComponents = c; }
  /** reloadDecorations(forDateComponents:animated:): re-ask decorationFor. */
  reloadDecorations(_forDateComponents: DateComponents[] = [], _animated = false) { this.decorationsVersion++; }

  static override styles = [...UIDatePicker.styles, css`
    :host([multi]) .day.selected .c, :host([no-selection]) .day.selected .c { background: none; color: var(--ui-color-label); font-weight: inherit; }
    :host([multi]) .day.selected.today .c, :host([no-selection]) .day.selected.today .c { color: var(--ui-tint); }
    .day.ms .c { background: color-mix(in srgb, var(--ui-tint) 14%, transparent) !important; color: var(--ui-tint) !important; }
    /* Measured (probe calendar-view-multi, 320 pt wide): 57.5 pt week rows; the default decoration is a system-fill dot, 10 pt when large, centred on the cell's bottom edge. */
    :host { --cal-row: 57.5px; }
    /* The weekday row sits 7.9 pt lower and the first week 9.1 pt higher than in the date picker's inline calendar. */
    .grid { padding: 1.56px 1.4px 0 0.8px; }
    .wd { position: relative; top: 11.6px; }
    .dec { position: absolute; top: calc(100% - 0.55px); left: 50%; transform: translate(-50%, -50%); width: 6px; height: 6px; border-radius: 50%; background: var(--ui-color-system-fill); pointer-events: none; display: flex; align-items: center; justify-content: center; }
    .dec.medium { width: 8px; height: 8px; } .dec.large { width: 10px; height: 10px; }
    .dec.img { background: none; width: auto; height: auto; }
    .dec.custom { background: none; width: auto; height: auto; }
  `];

  protected override willUpdate(changed: PropertyValues) {
    super.willUpdate(changed);
    if (this.#pendingVisible) { const c = this.#pendingVisible; this.#pendingVisible = null; this.shownMonth = new Date(c.year ?? 1970, (c.month ?? 1) - 1, 1); }
    this.preferredDatePickerStyle = 'inline';
    if (this.availableDateRange) { this.minimumDate = this.availableDateRange.start; this.maximumDate = this.availableDateRange.end; }
    const sel = this.selectionBehavior;
    this.toggleAttribute('multi', sel instanceof UICalendarSelectionMultiDate);
    this.toggleAttribute('no-selection', !sel || (sel instanceof UICalendarSelectionSingleDate && !sel.selectedDate));
    if (sel instanceof UICalendarSelectionSingleDate && sel.selectedDate) this.date = dateFromDC(sel.selectedDate);
  }

  protected override firstUpdated(changed: PropertyValues) {
    super.firstUpdated?.(changed);
    // Capture so a multi-date tap never reaches the date picker's own single-date pick.
    this.renderRoot.addEventListener('click', (e) => {
      const day = (e.target as Element).closest?.('button.day') as HTMLButtonElement | null;
      if (!day || day.disabled) return;
      const dc = this.#dcOf(day);
      const sel = this.selectionBehavior;
      if (!sel) { e.stopImmediatePropagation(); return; }
      if (sel instanceof UICalendarSelectionMultiDate) { e.stopImmediatePropagation(); if (sel.tap(dc)) this.requestUpdate(); }
      else if (!sel.tap(dc)) e.stopImmediatePropagation();
      else this.requestUpdate();
    }, true);
  }
  #dcOf(day: HTMLElement): DateComponents {
    const n = Number(day.querySelector('.c')?.textContent);
    return { year: this.shownMonth.getFullYear(), month: this.shownMonth.getMonth() + 1, day: n };
  }

  protected override updated(changed: PropertyValues) {
    super.updated?.(changed);
    const sel = this.selectionBehavior;
    this.renderRoot.querySelectorAll<HTMLElement>('button.day').forEach((day) => {
      const dc = this.#dcOf(day);
      day.classList.toggle('ms', sel instanceof UICalendarSelectionMultiDate && sel.isSelected(dc));
      day.querySelector('.dec')?.remove();
      const dec = this.decorationFor?.(dc);
      if (!dec) return;
      const el = document.createElement('span');
      el.className = 'dec';
      if (dec.kind === 'default') { el.classList.add(dec.size ?? 'small'); if (dec.color) el.style.background = dec.color; }
      else if (dec.kind === 'image') { el.classList.add('img'); const i = document.createElement('ui-image-view'); i.setAttribute('image', dec.image); i.setAttribute('point-size', '10'); if (dec.color) i.style.color = dec.color; i.setAttribute('tint-color', 'tint'); el.append(i); }
      else { el.classList.add('custom'); el.append(dec.render()); }
      day.append(el);
    });
  }
}
define('ui-calendar-view', UICalendarView);
declare global { interface HTMLElementTagNameMap { 'ui-calendar-view': UICalendarView } }
