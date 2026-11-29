import UIKit

/// The project icon tile (§4.1.2, custom code allowed by §1.6 #3): a rounded square with
/// continuous corners (radius 22.5% of its size) in the project colour, carrying a white
/// semibold SF Symbol at 60% of the tile.
///
/// Drawn once per (symbol, colour, size) with `UIGraphicsImageRenderer`, with a variant per
/// appearance and contrast registered on one `UIImageAsset`, so image views switch variants
/// by themselves when the appearance changes.
enum ProjectTile {
    /// Base size in lists, before Dynamic Type scaling.
    static let listSize: CGFloat = 29
    static let maximumListSize: CGFloat = 44
    /// Size in the Project Editor preview.
    static let editorSize: CGFloat = 72

    private static var cache: [String: UIImage] = [:]

    /// The list size scaled with `UIFontMetrics(forTextStyle: .body)`, capped at 44 pt.
    static func scaledListSize(for traitCollection: UITraitCollection) -> CGFloat {
        min(UIFontMetrics(forTextStyle: .body).scaledValue(for: listSize, compatibleWith: traitCollection), maximumListSize)
    }

    static func image(symbolName: String, color: ProjectColor, size: CGFloat) -> UIImage {
        let key = "\(symbolName)|\(color.rawValue)|\(size)"
        if let cached = cache[key] { return cached }
        let asset = UIImageAsset()
        for style in [UIUserInterfaceStyle.light, .dark] {
            for contrast in [UIAccessibilityContrast.normal, .high] {
                let traits = UITraitCollection { traits in
                    traits.userInterfaceStyle = style
                    traits.accessibilityContrast = contrast
                    traits.displayScale = UITraitCollection.current.displayScale
                }
                asset.register(render(symbolName: symbolName, color: color.uiColor.resolvedColor(with: traits), size: size, traits: traits), with: traits)
            }
        }
        let image = asset.image(with: UITraitCollection.current)
        cache[key] = image
        return image
    }

    private static func render(symbolName: String, color: UIColor, size: CGFloat, traits: UITraitCollection) -> UIImage {
        let format = UIGraphicsImageRendererFormat(for: traits)
        let bounds = CGRect(x: 0, y: 0, width: size, height: size)
        return UIGraphicsImageRenderer(bounds: bounds, format: format).image { _ in
            color.setFill()
            UIBezierPath(roundedRect: bounds, cornerRadius: size * 0.225).fill()
            let configuration = UIImage.SymbolConfiguration(pointSize: size * 0.6, weight: .semibold)
            guard let symbol = UIImage(systemName: symbolName, withConfiguration: configuration)?
                .withTintColor(.white, renderingMode: .alwaysOriginal) else { return }
            let box = size * 0.6
            let scale = min(box / symbol.size.width, box / symbol.size.height)
            let drawSize = CGSize(width: symbol.size.width * scale, height: symbol.size.height * scale)
            symbol.draw(in: CGRect(x: (size - drawSize.width) / 2, y: (size - drawSize.height) / 2,
                                   width: drawSize.width, height: drawSize.height))
        }
    }
}
