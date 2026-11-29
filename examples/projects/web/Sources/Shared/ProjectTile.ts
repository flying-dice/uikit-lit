import {
  CGRectMake, UIBezierPath, UIColor, UIFontMetrics, UIGraphicsImageRenderer, UIGraphicsImageRendererFormat, UIImage,
  UIImageAsset, UIImageSymbolConfiguration, UITraitCollection,
} from 'uikit-lit';
import type { ProjectColor } from '../Model/ProjectColor.js';

/**
 * The project icon tile (§4.1.2, custom code allowed by §1.6 #3): a rounded square with
 * continuous corners (radius 22.5% of its size) in the project colour, carrying a white
 * semibold SF Symbol at 60% of the tile.
 *
 * Drawn once per (symbol, colour, size) with `UIGraphicsImageRenderer`, with a variant per
 * appearance and contrast registered on one `UIImageAsset`, so image views switch variants
 * by themselves when the appearance changes.
 */
export abstract class ProjectTile {
  /** Base size in lists, before Dynamic Type scaling. */
  static readonly listSize = 29;
  static readonly maximumListSize = 44;
  /** Size in the Project Editor preview. */
  static readonly editorSize = 72;

  private static cache = new Map<string, UIImage>();

  /** The list size scaled with `UIFontMetrics(forTextStyle: .body)`, capped at 44 pt. */
  static scaledListSize(traitCollection: UITraitCollection): number {
    return Math.min(new UIFontMetrics('body').scaledValue(ProjectTile.listSize, traitCollection), ProjectTile.maximumListSize);
  }

  static image(symbolName: string, color: ProjectColor, size: number): UIImage {
    const key = `${symbolName}|${color.rawValue}|${size}`;
    const cached = ProjectTile.cache.get(key);
    if (cached) return cached;
    const asset = new UIImageAsset();
    for (const style of ['light', 'dark'] as const) {
      for (const contrast of ['normal', 'high'] as const) {
        const traits = new UITraitCollection((traits) => {
          traits.userInterfaceStyle = style;
          traits.accessibilityContrast = contrast;
          traits.displayScale = UITraitCollection.current.displayScale;
        });
        // render(…) resolves the dynamic colour for `traits` when it fills (Swift: color.uiColor.resolvedColor(with:)).
        asset.register(ProjectTile.render(symbolName, color.uiColor, size, traits), traits);
      }
    }
    const image = asset.image(UITraitCollection.current);
    ProjectTile.cache.set(key, image);
    return image;
  }

  private static render(symbolName: string, color: UIColor, size: number, traits: UITraitCollection): UIImage {
    const format = new UIGraphicsImageRendererFormat(traits);
    const bounds = CGRectMake(0, 0, size, size);
    return new UIGraphicsImageRenderer({ bounds, format }).image(() => {
      color.setFill();
      new UIBezierPath({ roundedRect: bounds, cornerRadius: size * 0.225 }).fill();
      const configuration = UIImageSymbolConfiguration.withPointSize(size * 0.6, 'semibold');
      const symbol = UIImage.systemImage(symbolName, configuration).withTintColor(UIColor.white, 'alwaysOriginal');
      if (symbol.size.width === 0 || symbol.size.height === 0) return;
      const box = size * 0.6;
      const scale = Math.min(box / symbol.size.width, box / symbol.size.height);
      const drawSize = { width: symbol.size.width * scale, height: symbol.size.height * scale };
      symbol.draw(CGRectMake((size - drawSize.width) / 2, (size - drawSize.height) / 2, drawSize.width, drawSize.height));
    });
  }
}
