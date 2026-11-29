import UIKit

/// The 12 project colours (§8.5), in Project Editor order. Stored by name and
/// resolved to a dynamic system colour, so dark mode and Increase Contrast come free.
enum ProjectColor: String, Codable, CaseIterable {
    case red, orange, yellow, green, mint, teal, cyan, blue, indigo, purple, pink, brown

    var uiColor: UIColor {
        switch self {
        case .red: return .systemRed
        case .orange: return .systemOrange
        case .yellow: return .systemYellow
        case .green: return .systemGreen
        case .mint: return .systemMint
        case .teal: return .systemTeal
        case .cyan: return .systemCyan
        case .blue: return .systemBlue
        case .indigo: return .systemIndigo
        case .purple: return .systemPurple
        case .pink: return .systemPink
        case .brown: return .systemBrown
        }
    }

    /// Accessibility label for the swatch ("Blue").
    var title: String {
        rawValue.prefix(1).uppercased() + rawValue.dropFirst()
    }
}
