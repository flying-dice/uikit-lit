import { Calendar } from 'uikit-lit';

const pad = (value: number, width: number) => String(value).padStart(width, '0');

/**
 * Date-only values (`dueDate`) are `yyyy-MM-dd` strings, read in the user's current
 * calendar and time zone (§2.1).
 */
export abstract class DateOnly {
  static string(from: Date, calendar: Calendar = Calendar.current): string {
    const parts = calendar.dateComponents(['year', 'month', 'day'], { from });
    return `${pad(parts.year ?? 0, 4)}-${pad(parts.month ?? 0, 2)}-${pad(parts.day ?? 0, 2)}`;
  }

  /** Start of that day in `calendar`. */
  static date(from: string, calendar: Calendar = Calendar.current): Date | null {
    const parts = from.split('-').filter((part) => /^\d+$/.test(part)).map(Number);
    if (parts.length !== 3) return null;
    return calendar.date({ year: parts[0], month: parts[1], day: parts[2] });
  }
}
