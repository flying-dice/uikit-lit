import { UserDefaults } from 'uikit-lit';

/**
 * The app's "now". The `?clock=<ISO 8601 instant>` and `?timeZone=<identifier>` launch arguments pin it, so the
 * sample data's relative dates and every date the app shows ("Due Thu", "17:26", "2 days ago") are the same on
 * every run; the parity screenshot set relies on that. Without them it's the system clock and time zone.
 */
export abstract class AppClock {
  static #fixed: Date | null | undefined;
  private static get fixed(): Date | null {
    if (AppClock.#fixed === undefined) {
      const value = UserDefaults.standard.string('clock');
      const date = value ? new Date(value) : null;
      AppClock.#fixed = date && !Number.isNaN(date.getTime()) ? date : null;
    }
    return AppClock.#fixed;
  }

  static get now(): Date {
    const fixed = AppClock.fixed;
    return fixed ? new Date(fixed.getTime()) : new Date();
  }

  /**
   * Applies `-timeZone` before anything formats a date. A page can't change its own time zone: the browser's applies
   * (the parity capture sets it with Playwright's timezoneId), so this only reads the argument, for parity with Swift.
   */
  static applyLaunchTimeZone() {
    void UserDefaults.standard.string('timeZone');
  }
}
