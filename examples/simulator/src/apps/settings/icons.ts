import { UIImage, UIImageSymbolConfiguration } from 'uikit-lit';

const cache = new Map<string, string>();

/**
 * A Settings-style icon: a white glyph on a coloured 29 pt square, as an image (data URL). Cells round it with
 * imageProperties.cornerRadius = 7, as UIKit apps do with their own icon images.
 */
export function settingsIcon(symbol: string, color: string): string {
  const key = `${symbol}|${color}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const g = UIImage.renderSymbol(symbol, UIImageSymbolConfiguration.withPointSize(17, 'medium'));
  const size = 29;
  const glyph = g ? g.svg.replace('<svg ', `<svg x="${(size - g.width) / 2}" y="${(size - g.height) / 2}" `) : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" color="#fff">`
    + `<rect width="${size}" height="${size}" fill="${color}"/>${glyph}</svg>`;
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  cache.set(key, url);
  return url;
}

/** iOS system colours used by Settings icons (light-mode values; the icons don't adapt). */
export const tint = {
  gray: '#8E8E93', blue: '#007AFF', orange: '#FF9500', green: '#34C759', red: '#FF3B30',
  indigo: '#5856D6', teal: '#30B0C7', pink: '#FF2D55', purple: '#AF52DE', cyan: '#32ADE6',
} as const;
