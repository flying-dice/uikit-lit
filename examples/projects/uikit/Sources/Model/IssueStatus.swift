import UIKit

/// The fixed workflow (D5): To Do, In Progress, Done, always in this order.
enum IssueStatus: String, Codable, CaseIterable {
    case todo, inProgress, done

    var title: String {
        switch self {
        case .todo: return "To Do"
        case .inProgress: return "In Progress"
        case .done: return "Done"
        }
    }

    var symbolName: String {
        switch self {
        case .todo: return "circle"
        case .inProgress: return "circle.lefthalf.filled"
        case .done: return "checkmark.circle.fill"
        }
    }

    var color: UIColor {
        switch self {
        case .todo: return .secondaryLabel
        case .inProgress: return .systemBlue
        case .done: return .systemGreen
        }
    }

    var isOpen: Bool { self != .done }
}
