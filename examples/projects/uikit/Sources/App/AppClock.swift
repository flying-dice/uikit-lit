import Foundation

/// The app's "now". The `-clock <ISO 8601 instant>` and `-timeZone <identifier>` launch arguments pin it, so the
/// sample data's relative dates and every date the app shows ("Due Thu", "17:26", "2 days ago") are the same on
/// every run; the parity screenshot set relies on that. Without them it's the system clock and time zone.
enum AppClock {
    private static let fixed: Date? = UserDefaults.standard.string(forKey: "clock")
        .flatMap { ISO8601DateFormatter().date(from: $0) }

    static var now: Date { fixed ?? Date() }

    /// Applies `-timeZone` before anything formats a date.
    static func applyLaunchTimeZone() {
        guard let identifier = UserDefaults.standard.string(forKey: "timeZone"),
              let timeZone = TimeZone(identifier: identifier) else { return }
        NSTimeZone.default = timeZone
    }
}
