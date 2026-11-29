import { Calendar } from 'uikit-lit';
import type { Issue } from '../Model/Issue.js';
import { DateOnly } from '../Model/DateOnly.js';
import { AppClock } from '../App/AppClock.js';

/** Date strings used in rows and footers (§1.5: `Date.FormatStyle` and `RelativeDateTimeFormatter`, here Intl). */
export abstract class DateText {
  /** "Due Today", "Due Tomorrow", "Due Fri" (within a week), "Due 12 Dec". */
  static due(dueDate: string, today: Date = AppClock.now, calendar: Calendar = Calendar.current): string {
    const due = DateOnly.date(dueDate, calendar);
    if (!due) return dueDate;
    const start = calendar.startOfDay(today);
    const days = calendar.dateComponents(['day'], { from: start, to: due }).day ?? 0;
    switch (true) {
      case days === 0: return 'Due Today';
      case days === 1: return 'Due Tomorrow';
      case days >= 2 && days <= 6: return 'Due ' + due.toLocaleDateString(undefined, { weekday: 'short' });
      default: return 'Due ' + DateText.shortDate(due, today, calendar);
    }
  }

  static dueUrgency(dueDate: string, isDone: boolean, today: Date = AppClock.now, calendar: Calendar = Calendar.current): DateText.DueUrgency {
    const due = DateOnly.date(dueDate, calendar);
    if (isDone || !due) return 'normal';
    const days = calendar.dateComponents(['day'], { from: calendar.startOfDay(today), to: due }).day ?? 0;
    if (days < 0) return 'overdue';
    if (days <= 1) return 'soon';
    return 'normal';
  }

  /** "12 Dec", or "12 Dec 2025" outside the current year. */
  static shortDate(date: Date, today: Date = AppClock.now, calendar: Calendar = Calendar.current): string {
    if (calendar.component('year', { from: date }) === calendar.component('year', { from: today })) {
      return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
    }
    return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  }

  /**
   * When a Recent item was viewed: the time for Today, the weekday for the last 7 days,
   * the date otherwise (§4.6).
   */
  static viewed(date: Date, today: Date = AppClock.now, calendar: Calendar = Calendar.current): string {
    if (calendar.isDate(date, { inSameDayAs: today })) {
      return date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
    }
    const days = calendar.dateComponents(['day'], { from: calendar.startOfDay(date), to: calendar.startOfDay(today) }).day ?? 0;
    if (days < 7) {
      return date.toLocaleDateString(undefined, { weekday: 'short' });
    }
    return DateText.shortDate(date, today, calendar);
  }

  /** "Updated 2 days ago". */
  static updated(date: Date, now: Date = AppClock.now): string {
    if ((now.getTime() - date.getTime()) / 1000 < 60) return 'Updated just now';
    // RelativeDateTimeFormatter(unitsStyle: .full) names the largest whole unit.
    const formatter = new Intl.RelativeTimeFormat(undefined, { numeric: 'always', style: 'long' });
    const seconds = (date.getTime() - now.getTime()) / 1000;
    const units: [Intl.RelativeTimeFormatUnit, number][] = [['year', 31_536_000], ['month', 2_592_000], ['week', 604_800], ['day', 86_400], ['hour', 3_600], ['minute', 60], ['second', 1]];
    const [unit, length] = units.find(([, s]) => Math.abs(seconds) >= s) ?? ['second', 1];
    return 'Updated ' + formatter.format(Math.trunc(seconds / length), unit);
  }

  /** "Created 12 Nov 2026 · Updated 2 hours ago · Completed 3 Dec" (§4.10, §4.11). */
  static issueFooter(issue: Issue, options: { includesCompleted: boolean; now?: Date }): string {
    const now = options.now ?? AppClock.now;
    // .dateTime.day().month(.abbreviated).year()
    const created = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' }).format(issue.createdAt);
    const parts = ['Created ' + created, DateText.updated(issue.updatedAt, now)];
    if (options.includesCompleted && issue.completedAt) {
      parts.push('Completed ' + DateText.shortDate(issue.completedAt, now));
    }
    return parts.join(' · ');
  }
}

export declare namespace DateText {
  /** `normal`; `soon` (today or tomorrow: `systemOrange`); `overdue` (before today and not done: `systemRed`). */
  type DueUrgency = 'normal' | 'soon' | 'overdue';
}
