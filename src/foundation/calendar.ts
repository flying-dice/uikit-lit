/**
 * Calendar / DateComponents (Foundation, NSCalendar.h): Gregorian date arithmetic in the user's time zone, the part
 * of Foundation that date-only values, relative dates and calendar buckets lean on.
 *
 *   const calendar = Calendar.current;
 *   const start = calendar.startOfDay(today);
 *   const due = calendar.date({ byAdding: 'day', value: 7, to: start });
 *   const days = calendar.dateComponents(['day'], { from: start, to: due }).day;
 *   calendar.isDate(viewedAt, { inSameDayAs: today });
 *
 * Formatting stays with the platform (Date.FormatStyle and RelativeDateTimeFormatter → Intl).
 */
export type CalendarComponent = 'era' | 'year' | 'month' | 'day' | 'hour' | 'minute' | 'second' | 'nanosecond' | 'weekday';

/** DateComponents: unset components are undefined. `weekday` is 1 (Sunday) … 7, as in Foundation. */
export interface DateComponents {
  year?: number;
  month?: number;
  day?: number;
  hour?: number;
  minute?: number;
  second?: number;
  nanosecond?: number;
  weekday?: number;
}

const MS = { day: 86_400_000, hour: 3_600_000, minute: 60_000, second: 1_000 } as const;

/** Wall-clock time as if it were UTC, so differences count calendar days across DST changes. */
const wallClock = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds(), d.getMilliseconds());

export class Calendar {
  /** Calendar.current: the Gregorian calendar in the user's current time zone. */
  static get current(): Calendar { return current; }
  readonly identifier = 'gregorian';
  readonly timeZone = typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : 'UTC';
  /**
   * Calendar.firstWeekday: 1 = Sunday … 7 = Saturday, from the locale (Monday, 2, in en-GB; Sunday, 1, in en-US), as
   * Foundation's autoupdating calendar takes it from the region.
   */
  get firstWeekday(): number {
    try {
      const locale = new Intl.Locale(Intl.DateTimeFormat().resolvedOptions().locale) as Intl.Locale & { getWeekInfo?: () => { firstDay: number }; weekInfo?: { firstDay: number } };
      const first = locale.getWeekInfo?.().firstDay ?? locale.weekInfo?.firstDay;
      // Intl counts 1 = Monday … 7 = Sunday.
      return first ? (first % 7) + 1 : 1;
    } catch { return 1; }
  }

  /** startOfDay(for:) */
  startOfDay(date: Date): Date { return new Date(date.getFullYear(), date.getMonth(), date.getDate()); }

  /** date(from:) — the first instant matching the components; missing components take their smallest value. */
  date(components: DateComponents): Date | null;
  /** date(byAdding:value:to:) — e.g. `{ byAdding: 'day', value: -1, to: today }` keeps the wall-clock time. */
  date(options: { byAdding: CalendarComponent; value: number; to: Date }): Date | null;
  date(arg: DateComponents | { byAdding: CalendarComponent; value: number; to: Date }): Date | null {
    if ('byAdding' in arg) {
      const d = new Date(arg.to.getTime());
      switch (arg.byAdding) {
        case 'year': d.setFullYear(d.getFullYear() + arg.value); break;
        case 'month': d.setMonth(d.getMonth() + arg.value); break;
        case 'day': case 'weekday': d.setDate(d.getDate() + arg.value); break;
        case 'hour': return new Date(d.getTime() + arg.value * MS.hour);
        case 'minute': return new Date(d.getTime() + arg.value * MS.minute);
        case 'second': return new Date(d.getTime() + arg.value * MS.second);
        case 'nanosecond': return new Date(d.getTime() + arg.value / 1e6);
        default: return null;
      }
      return d;
    }
    const c = arg;
    if (c.year === undefined) return null;
    return new Date(c.year, (c.month ?? 1) - 1, c.day ?? 1, c.hour ?? 0, c.minute ?? 0, c.second ?? 0, (c.nanosecond ?? 0) / 1e6);
  }

  /**
   * dateComponents(_:from:) — the components of one date — and dateComponents(_:from:to:) — the difference between
   * two dates, truncated toward zero (`day` counts calendar days, so a DST change doesn't shift it).
   */
  dateComponents(components: CalendarComponent[], options: { from: Date; to?: Date }): DateComponents {
    const out: DateComponents = {};
    const { from, to } = options;
    if (!to) {
      for (const c of components) {
        switch (c) {
          case 'year': out.year = from.getFullYear(); break;
          case 'month': out.month = from.getMonth() + 1; break;
          case 'day': out.day = from.getDate(); break;
          case 'hour': out.hour = from.getHours(); break;
          case 'minute': out.minute = from.getMinutes(); break;
          case 'second': out.second = from.getSeconds(); break;
          case 'nanosecond': out.nanosecond = from.getMilliseconds() * 1e6; break;
          case 'weekday': out.weekday = from.getDay() + 1; break;
        }
      }
      return out;
    }
    const delta = wallClock(to) - wallClock(from);
    const sign = Math.sign(delta);
    let rest = Math.abs(delta);
    if (components.includes('year') || components.includes('month')) {
      let months = (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth());
      // Not a whole month yet if the later date's day / time hasn't reached the earlier one's.
      const shifted = this.date({ byAdding: 'month', value: months, to: from })!;
      if (sign > 0 && shifted > to) months -= 1;
      if (sign < 0 && shifted < to) months += 1;
      if (components.includes('year')) { out.year = Math.trunc(months / 12); months -= out.year * 12; }
      if (components.includes('month')) out.month = months;
      const anchor = this.date({ byAdding: 'month', value: (out.year ?? 0) * 12 + (out.month ?? 0), to: from })!;
      rest = Math.abs(wallClock(to) - wallClock(anchor));
    }
    for (const unit of ['day', 'hour', 'minute', 'second'] as const) {
      if (!components.includes(unit)) continue;
      const n = Math.floor(rest / MS[unit]);
      out[unit] = n * sign || 0;
      rest -= n * MS[unit];
    }
    return out;
  }

  /** component(_:from:) */
  component(component: CalendarComponent, options: { from: Date }): number {
    const c = this.dateComponents([component], options) as Record<string, number | undefined>;
    return c[component] ?? 0;
  }

  /** isDate(_:inSameDayAs:) */
  isDate(date: Date, options: { inSameDayAs: Date }): boolean {
    const other = options.inSameDayAs;
    return date.getFullYear() === other.getFullYear() && date.getMonth() === other.getMonth() && date.getDate() === other.getDate();
  }

  /** isDateInToday(_:) */
  isDateInToday(date: Date): boolean { return this.isDate(date, { inSameDayAs: new Date() }); }
  /** isDateInYesterday(_:) */
  isDateInYesterday(date: Date): boolean { return this.isDate(date, { inSameDayAs: this.date({ byAdding: 'day', value: -1, to: new Date() })! }); }
}

const current = new Calendar();
