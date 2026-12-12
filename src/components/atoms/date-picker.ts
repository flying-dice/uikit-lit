/**
 * <ui-date-picker> — UIDatePicker (UIDatePicker.h), date mode.
 *
 * date · minimumDate · maximumDate · preferredDatePickerStyle: automatic | compact | inline
 * (automatic = compact, as in UIKit) · datePickerMode: date. Fires `valueChanged` { date }.
 * Compact: a tinted capsule with the formatted date; tapping it presents the inline calendar in a popover.
 * Inline: month header with previous / next, weekday symbols and a day grid; today in the tint colour, the selected
 * day on a tinted circle.
 * Set touch-targets (touchTargets) on an inline picker for a static month label and 44 px touch targets.
 * Allow at least 308 px of inline space for all seven date columns.
 */
import { Calendar } from '../../foundation/calendar.js';
import { html, css, nothing, type PropertyValues } from 'lit';
import { UIControl } from '../../foundation/control.js';
import { define, closestComposed } from '../../foundation/view.js';
import { styleFont, sysFont } from '../shared.js';
import type { UIPopover } from '../organisms/popover.js';
import '../organisms/popover.js';
import './image-view.js';

export type UIDatePickerStyle = 'automatic' | 'compact' | 'inline';

const dayStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const sameDay = (a: Date | null, b: Date | null) => !!a && !!b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

export class UIDatePicker extends UIControl {
  static override properties = {
    ...UIControl.properties,
    date: { attribute: false },
    minimumDate: { attribute: false },
    maximumDate: { attribute: false },
    preferredDatePickerStyle: { attribute: 'preferred-date-picker-style' },
    datePickerMode: { attribute: 'date-picker-mode' },
    touchTargets: { type: Boolean, attribute: 'touch-targets', reflect: true },
    shownMonth: { state: true },
  };
  date: Date = dayStart(new Date());
  minimumDate: Date | null = null;
  maximumDate: Date | null = null;
  preferredDatePickerStyle: UIDatePickerStyle = 'automatic';
  datePickerMode: 'date' = 'date';
  touchTargets = false;
  /** First day of the month the inline calendar shows. */
  shownMonth: Date = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  private calendarPopover: UIPopover | null = null;

  protected override get firesPrimaryActionOnTouchUp() { return false; }
  protected override get handlesOwnTracking() { return true; }

  static override styles = [UIControl.baseStyles, css`
    :host { display: inline-block; }
    .pill { all: unset; padding: 6.67px 12px; border-radius: 6px; background: var(--ui-color-tertiary-system-fill); color: var(--ui-color-label); ${styleFont('body')}; cursor: default; }
    .pill.open { color: var(--ui-tint); } /* UIKit: label colour at rest, tint while its calendar is presented */
    /* UIKit's inline calendar, measured from XCUIElement frames: the header is 37.67 pt tall 16 pt below the top, the first week
       row starts 70.33 pt under the header's top; embedded in a list row the weeks are 43.67 pt tall, in a popover 45.67 pt. */
    :host { --cal-row: 43.67px; --cal-head-start: 8px; --cal-nav-end: -6px; --cal-grid-inset: 2.5px; }
    :host([inline]:not([calendar-popover])) { display: block; container-type: inline-size; }
    /* UICalendarView is at most 391 pt wide and centred (regular width); its day rows are as tall as its columns are wide. */
    @container (min-width: 391px) { .cal { max-width: 391px; margin-inline: auto; --cal-row: 55.5px; }
      /* Seven 55.5 pt columns flush with the leading edge (XCUIElement frames), the first week row 71 pt under the header's top. */
      .cal .grid { padding: 11.35px 2.5px 0 0; } }
    /* Not the HTML popover attribute: its UA style (3 px black border, 0.25em padding, Canvas background) drew a black edge. The 7 px
       top and leading offset is what the calendar geometry below was measured with. */
    :host([calendar-popover]) { display: block; padding: 7px 0 0 7px; --cal-row: 45.67px; --cal-head-start: 16px; --cal-nav-end: 2px; --cal-grid-inset: 10.67px; }
    /* Regular-width popover (XCUIElement frames): seven 42.5 pt columns starting 11.75 pt in, the first week row 11.33 pt under the weekday row. */
    /* The compact overlay (iPhone): its frame is UIKit's own 319 x 332 pt, the calendar content 0.3 pt in from the leading edge, 1 pt above the top. */
    :host([calendar-popover='']) { padding: 0 0 0 0.3px; }
    :host([calendar-popover='']) .cal { margin-top: 0; }
    /* Against the shots (glyph extents): the title sits 1 pt lower than the popover's, the weekday row 3 pt, the day grid 0.33 pt higher and 0.2 pt to the leading side. */
    :host([calendar-popover='']) .wd { position: relative; top: 2.33px; left: 0.1px; margin-right: -0.47px; }
    /* The disclosure chevron sits 2.6 pt closer to the title than the popover's 6 pt gap (centroids, 7 px). */
    :host([calendar-popover='']) .month .t { gap: 3.4px; }
    :host([calendar-popover='']) .month ui-image-view { margin-top: -0.2px; }
    :host([calendar-popover='']) .grid { padding-top: 10.45px; position: relative; left: -0.49px; }
    /* Glyph centroids against the shots: the month title sits 0.27 pt and the day numbers 0.37 pt further leading, the numbers 0.12 pt lower, than the popover's geometry puts them. */
    :host([calendar-popover='']) .month { margin-inline-start: -0.27px; }
    :host([calendar-popover=regular]) { --cal-row: 45.5px; --cal-head-start: 17.25px; --cal-nav-end: 0.75px; }
    :host([calendar-popover=regular]) .grid { padding: 11.33px 10.75px 0 11.75px; }
    .cal { width: 100%; min-width: 280px; padding: 16px 0 9.33px; box-sizing: border-box; position: relative; }
    :host([calendar-popover]) .cal { width: 320px; }
    .head { position: relative; height: 37.67px; }
    .month { all: unset; position: absolute; inset-inline-start: var(--cal-head-start); top: 0; width: 151.33px; height: 37.67px; display: flex; align-items: center; padding-inline-start: 4px; box-sizing: border-box; cursor: default; }
    .month .t { ${sysFont(17, 'semibold')}; display: flex; align-items: center; gap: 6px; height: 29.67px; min-width: 129px; white-space: nowrap; }
    .month ui-image-view { margin-top: 1px; }
    .nav { position: absolute; inset-inline-end: var(--cal-nav-end); top: 0; display: flex; }
    .nav button { all: unset; display: flex; align-items: center; justify-content: center; width: 43.33px; height: 37.67px; cursor: default; }
    :host([calendar-popover=regular]) .nav button { width: 43.5px; }
    @container (min-width: 391px) { .nav button { width: 43.5px; } }
    .nav button[disabled] { opacity: 0.3; }
    .grid { display: grid; grid-template-columns: repeat(7, 1fr); padding: 10.66px var(--cal-grid-inset) 0; text-align: center; }
    .wd { ${sysFont(13, 'semibold')}; color: var(--ui-color-tertiary-label); text-transform: uppercase; height: 22px; line-height: 22px; }
    .day { all: unset; height: var(--cal-row); display: flex; align-items: center; justify-content: center; position: relative; ${sysFont(20)}; color: var(--ui-color-label); cursor: default; }
    .day .c { width: 40px; height: 40px; border-radius: 50%; display: flex; align-items: center; justify-content: center; }
    .day.today { color: var(--ui-tint); }
    .day.selected .c { background: color-mix(in srgb, var(--ui-tint) 14%, transparent); color: var(--ui-tint); ${sysFont(20, 'semibold')}; }
    .day[disabled] { color: var(--ui-color-quaternary-label); }

    :host([touch-targets]) { --cal-target: 44px; }
    :host([touch-targets]) .cal { min-width: 0; }
    :host([touch-targets]) :is(.head, .month) { height: var(--cal-target); }
    :host([touch-targets]) .month {
      width: auto;
      inset-inline-end: calc(2 * var(--cal-target));
      padding-inline-end: 8px;
    }
    :host([touch-targets]) .month .t {
      display: block; height: auto; min-width: 0;
      overflow: hidden; text-overflow: ellipsis;
    }
    :host([touch-targets]) .nav { inset-inline-end: 0; }
    :host([touch-targets]) .nav button { width: var(--cal-target); height: var(--cal-target); }
    :host([touch-targets]) .cal .grid {
      grid-template-columns: repeat(7, minmax(var(--cal-target), 1fr));
      padding-inline: 0;
      overflow-x: auto;
    }
    :host([touch-targets]) .day { min-height: var(--cal-target); }
    :host([touch-targets]) button:focus-visible { outline: 2px solid var(--ui-focus-ring, var(--ui-tint)); outline-offset: -2px; }
  `];

  private get style_(): 'compact' | 'inline' { return this.preferredDatePickerStyle === 'inline' ? 'inline' : 'compact'; }

  private inRange(d: Date) {
    return (!this.minimumDate || d >= dayStart(this.minimumDate)) && (!this.maximumDate || d <= dayStart(this.maximumDate));
  }

  private pick(d: Date) {
    if (!this.inRange(d)) return;
    this.date = d;
    this.sendActions('valueChanged', { date: d });
  }

  protected override willUpdate(changed: PropertyValues) {
    super.willUpdate(changed);
    if (changed.has('date') && this.date) this.shownMonth = new Date(this.date.getFullYear(), this.date.getMonth(), 1);
  }

  /** Compact style: present the inline calendar in a popover anchored to the capsule. */
  private openPopover() {
    const win = closestComposed(this, 'ui-window');
    if (!win || this.calendarPopover) return;
    const pop = document.createElement('ui-popover') as UIPopover;
    const cal = document.createElement('ui-date-picker') as UIDatePicker;
    cal.preferredDatePickerStyle = 'inline';
    cal.setAttribute('calendar-popover', this.traitCollection.horizontalSizeClass === 'regular' ? 'regular' : '');
    cal.date = this.date;
    cal.minimumDate = this.minimumDate;
    cal.maximumDate = this.maximumDate;
    cal.addEventListener('valueChanged', (e) => { e.stopPropagation(); this.pick((e as CustomEvent<{ date: Date }>).detail.date); pop.dismiss(); }); // a day tap picks and dismisses, as UIKit's compact calendar does
    pop.source = this.renderRoot.querySelector('.pill') as HTMLElement;
    pop.overlay = this.traitCollection.horizontalSizeClass !== 'regular';
    pop.preferredContentWidth = 320;
    pop.preferredContentHeight = 331;
    pop.append(cal);
    pop.addEventListener('didDismiss', () => { this.calendarPopover = null; this.requestUpdate(); setTimeout(() => pop.remove(), 300); }, { once: true });
    win.append(pop);
    this.calendarPopover = pop;
    this.requestUpdate();
    requestAnimationFrame(() => pop.present());
  }

  private renderCalendar() {
    const m = this.shownMonth;
    const first = new Date(m.getFullYear(), m.getMonth(), 1);
    const days = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
    // The week starts on the calendar's first weekday (Monday in en-GB), as UIDatePicker's calendar does.
    const firstWeekday = Calendar.current.firstWeekday - 1;
    const lead = (first.getDay() - firstWeekday + 7) % 7;
    const today = dayStart(new Date());
    const fmt = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' });
    const dayLabel = new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
    const wd = new Intl.DateTimeFormat(undefined, { weekday: 'short' });
    const symbols = Array.from({ length: 7 }, (_, i) => wd.format(new Date(2023, 0, 1 + firstWeekday + i)).slice(0, 3));
    const prev = new Date(m.getFullYear(), m.getMonth() - 1, 1);
    const next = new Date(m.getFullYear(), m.getMonth() + 1, 1);
    const prevDisabled = !!this.minimumDate && new Date(m.getFullYear(), m.getMonth(), 0) < dayStart(this.minimumDate);
    const nextDisabled = !!this.maximumDate && next > dayStart(this.maximumDate);
    const monthTitle = fmt.format(m);
    return html`<div class="cal" part="calendar">
      <div class="head">
        ${this.touchTargets
          ? html`<span class="month" data-testid="date-picker-month" aria-live="polite"><span class="t">${monthTitle}</span></span>`
          : html`<button class="month" aria-label="Show year picker"><span class="t">${monthTitle}<ui-image-view image="chevron.forward" point-size="15" symbol-weight="semibold" tint-color="tint" aria-hidden="true"></ui-image-view></span></button>`}
        <span class="nav">
          <button data-testid="date-picker-previous" aria-label="Previous Month" ?disabled=${prevDisabled} @click=${() => { this.shownMonth = prev; }}><ui-image-view image="chevron.backward" point-size="20" symbol-weight="medium" tint-color="tint"></ui-image-view></button>
          <button data-testid="date-picker-next" aria-label="Next Month" ?disabled=${nextDisabled} @click=${() => { this.shownMonth = next; }}><ui-image-view image="chevron.forward" point-size="20" symbol-weight="medium" tint-color="tint"></ui-image-view></button>
        </span></div>
      <div class="grid" role="grid" data-testid="date-picker-days">
        ${symbols.map((s) => html`<span class="wd">${s}</span>`)}
        ${Array.from({ length: lead }, () => html`<span></span>`)}
        ${Array.from({ length: days }, (_, i) => {
          const d = new Date(m.getFullYear(), m.getMonth(), i + 1);
          const cls = `day ${sameDay(d, today) ? 'today' : ''} ${sameDay(d, this.date) ? 'selected' : ''}`;
          return html`<button class=${cls} role="gridcell" data-testid="date-picker-day-${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}" aria-label=${dayLabel.format(d)} aria-selected=${sameDay(d, this.date)} ?disabled=${!this.inRange(d)} @click=${() => this.pick(d)}><span class="c">${i + 1}</span></button>`;
        })}
      </div></div>`;
  }

  protected override render() {
    this.toggleAttribute('inline', this.style_ === 'inline');
    if (this.style_ === 'inline') return this.renderCalendar();
    const label = this.date ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(this.date) : '';
    return html`<button class="pill ${this.calendarPopover ? 'open' : ''}" part="date" @click=${() => this.openPopover()}>${label || nothing}</button>`;
  }
}
define('ui-date-picker', UIDatePicker);
declare global { interface HTMLElementTagNameMap { 'ui-date-picker': UIDatePicker } }
