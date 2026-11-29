import UIKit

/// Issue types (§2.3). Colour is always paired with a distinct symbol shape (§8.5).
enum IssueType: String, Codable, CaseIterable {
    case task, bug, story

    var title: String {
        switch self {
        case .task: return "Task"
        case .bug: return "Bug"
        case .story: return "Story"
        }
    }

    var symbolName: String {
        switch self {
        case .task: return "checkmark.square.fill"
        case .bug: return "ladybug.fill"
        case .story: return "bookmark.fill"
        }
    }

    var color: UIColor {
        switch self {
        case .task: return .systemBlue
        case .bug: return .systemRed
        case .story: return .systemGreen
        }
    }
}
