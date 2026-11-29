import UIKit

/// Priorities (D10), in the Reminders vocabulary. "None" keeps rows quiet.
enum IssuePriority: String, Codable, CaseIterable {
    case none, low, medium, high

    var title: String {
        switch self {
        case .none: return "None"
        case .low: return "Low"
        case .medium: return "Medium"
        case .high: return "High"
        }
    }

    /// The row symbol. `nil` for None, which shows nothing in rows.
    var symbolName: String? {
        switch self {
        case .none: return nil
        case .low: return "exclamationmark"
        case .medium: return "exclamationmark.2"
        case .high: return "exclamationmark.3"
        }
    }

    var color: UIColor {
        switch self {
        case .none, .low: return .systemGray
        case .medium: return .systemOrange
        case .high: return .systemRed
        }
    }
}
