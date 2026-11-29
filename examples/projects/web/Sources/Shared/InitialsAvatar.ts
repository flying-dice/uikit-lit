import {
  CGRectMake, NSAttributedString, UIBezierPath, UIColor, UIFont, UIFontMetrics, UIGraphicsImageRenderer,
  UIGraphicsImageRendererFormat, UIImage, UIImageAsset, UITraitCollection,
} from 'uikit-lit';

/**
 * The initials avatar (§4.1.2, custom code allowed by §1.6 #3): a 22 pt circle (scaled by
 * `.footnote` metrics) in `tertiarySystemFill`, carrying initials in `.caption2` semibold
 * `label`. One `UIImageAsset` holds the light, dark and high-contrast variants.
 */
export abstract class InitialsAvatar {
  static readonly baseSize = 22;

  private static cache = new Map<string, UIImage>();

  static scaledSize(traitCollection: UITraitCollection): number {
    return new UIFontMetrics('footnote').scaledValue(InitialsAvatar.baseSize, traitCollection);
  }

  static image(initials: string, size: number): UIImage {
    const key = `${initials}|${size}`;
    const cached = InitialsAvatar.cache.get(key);
    if (cached) return cached;
    const asset = new UIImageAsset();
    for (const style of ['light', 'dark'] as const) {
      for (const contrast of ['normal', 'high'] as const) {
        const traits = new UITraitCollection((traits) => {
          traits.userInterfaceStyle = style;
          traits.accessibilityContrast = contrast;
          traits.displayScale = UITraitCollection.current.displayScale;
        });
        asset.register(InitialsAvatar.render(initials, size, traits), traits);
      }
    }
    const image = asset.image(UITraitCollection.current);
    InitialsAvatar.cache.set(key, image);
    return image;
  }

  private static render(initials: string, size: number, traits: UITraitCollection): UIImage {
    const format = new UIGraphicsImageRendererFormat(traits);
    const bounds = CGRectMake(0, 0, size, size);
    return new UIGraphicsImageRenderer({ bounds, format }).image(() => {
      // setFill() resolves the dynamic colour for the format's traits (Swift: resolvedColor(with:) first).
      UIColor.tertiarySystemFill.setFill();
      new UIBezierPath({ ovalIn: bounds }).fill();
      // `.caption2` at the default size, scaled with the circle: callers scale `size` for
      // Dynamic Type, so the initials always fit.
      const base = UIFont.preferredFont('caption2', new UITraitCollection({ preferredContentSizeCategory: 'large' }));
      const font = UIFont.systemFont(base.pointSize * size / InitialsAvatar.baseSize, 'semibold');
      const text = new NSAttributedString(initials, {
        font,
        foregroundColor: UIColor.label,
      });
      const textSize = text.size();
      text.draw({ x: (size - textSize.width) / 2, y: (size - textSize.height) / 2 });
    });
  }
}
