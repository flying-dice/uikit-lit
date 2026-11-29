import UIKit

/// The initials avatar (§4.1.2, custom code allowed by §1.6 #3): a 22 pt circle (scaled by
/// `.footnote` metrics) in `tertiarySystemFill`, carrying initials in `.caption2` semibold
/// `label`. One `UIImageAsset` holds the light, dark and high-contrast variants.
enum InitialsAvatar {
    static let baseSize: CGFloat = 22

    private static var cache: [String: UIImage] = [:]

    static func scaledSize(for traitCollection: UITraitCollection) -> CGFloat {
        UIFontMetrics(forTextStyle: .footnote).scaledValue(for: baseSize, compatibleWith: traitCollection)
    }

    static func image(initials: String, size: CGFloat) -> UIImage {
        let key = "\(initials)|\(size)"
        if let cached = cache[key] { return cached }
        let asset = UIImageAsset()
        for style in [UIUserInterfaceStyle.light, .dark] {
            for contrast in [UIAccessibilityContrast.normal, .high] {
                let traits = UITraitCollection { traits in
                    traits.userInterfaceStyle = style
                    traits.accessibilityContrast = contrast
                    traits.displayScale = UITraitCollection.current.displayScale
                }
                asset.register(render(initials: initials, size: size, traits: traits), with: traits)
            }
        }
        let image = asset.image(with: UITraitCollection.current)
        cache[key] = image
        return image
    }

    private static func render(initials: String, size: CGFloat, traits: UITraitCollection) -> UIImage {
        let format = UIGraphicsImageRendererFormat(for: traits)
        let bounds = CGRect(x: 0, y: 0, width: size, height: size)
        return UIGraphicsImageRenderer(bounds: bounds, format: format).image { _ in
            UIColor.tertiarySystemFill.resolvedColor(with: traits).setFill()
            UIBezierPath(ovalIn: bounds).fill()
            // `.caption2` at the default size, scaled with the circle: callers scale `size` for
            // Dynamic Type, so the initials always fit.
            let base = UIFont.preferredFont(forTextStyle: .caption2, compatibleWith: UITraitCollection(preferredContentSizeCategory: .large))
            let font = UIFont.systemFont(ofSize: base.pointSize * size / baseSize, weight: .semibold)
            let text = NSAttributedString(string: initials, attributes: [
                .font: font,
                .foregroundColor: UIColor.label.resolvedColor(with: traits),
            ])
            let textSize = text.size()
            text.draw(at: CGPoint(x: (size - textSize.width) / 2, y: (size - textSize.height) / 2))
        }
    }
}
