/**
 * The system fonts.
 *
 * The real iOS fonts (SF, SF Rounded, SF Mono, New York) are Apple's and never ship with the kit: a developer extracts
 * them from the iOS simulator runtime (`npm run fonts:extract` → apple-assets/, git-ignored), and the generated
 * apple-assets/fonts.register.ts hands them to `registerSystemFonts()`. Weight and optical size stay variable, as in
 * UIKit: the browser sets `opsz` from the font size (font-optical-sizing: auto), as CoreText does from the point size,
 * and `wght` from font-weight, which the kit sets to the value CoreText uses for each UIFont.Weight
 * (systemFontVariation in tokens/typography.ts).
 *
 * Everyone else gets the kit's open fallback (scripts/fonts/fallback.py), registered when the kit loads: Inter, Nunito,
 * Roboto Mono and Source Serif 4 under the kit's own family names, each fitted to SF by measurement. Their wght axes
 * are remapped so SF's weights land on the matching stroke weight, size-adjust brings their widths to SF's, and the
 * ascent / descent overrides put the line box and baseline where SF's are. Font stacks list the SF family first, so
 * registering the real fonts switches every view over.
 *
 * Faces are registered on the document (shadow roots can't declare @font-face).
 */
import fonts from '../tokens/generated/fonts.js';
import fallbackFonts from '../tokens/generated/fallback-fonts.js';

// Literal `new URL(…, import.meta.url)` calls, so bundlers (Vite, Storybook, Rollup, webpack) emit the files.
const fallbackURLs: Record<string, string> = {
  'UIKitText.woff2': new URL('../assets/fonts/UIKitText.woff2', import.meta.url).href,
  'UIKitText-Italic.woff2': new URL('../assets/fonts/UIKitText-Italic.woff2', import.meta.url).href,
  'UIKitRounded.woff2': new URL('../assets/fonts/UIKitRounded.woff2', import.meta.url).href,
  'UIKitMono.woff2': new URL('../assets/fonts/UIKitMono.woff2', import.meta.url).href,
  'UIKitMono-Italic.woff2': new URL('../assets/fonts/UIKitMono-Italic.woff2', import.meta.url).href,
  'UIKitSerif.woff2': new URL('../assets/fonts/UIKitSerif.woff2', import.meta.url).href,
  'UIKitSerif-Italic.woff2': new URL('../assets/fonts/UIKitSerif-Italic.woff2', import.meta.url).href,
};
// Fleet's faces, used as shipped (SIL OFL 1.1, unmodified): Inter for the UI, JetBrains Mono for monospaced text.
const fleetURLs = {
  inter: new URL('../assets/fonts/InterVariable.woff2', import.meta.url).href,
  interItalic: new URL('../assets/fonts/InterVariable-Italic.woff2', import.meta.url).href,
  mono: new URL('../assets/fonts/JetBrainsMono.woff2', import.meta.url).href,
  monoItalic: new URL('../assets/fonts/JetBrainsMono-Italic.woff2', import.meta.url).href,
};
/** The @font-face rules for Fleet's Inter and JetBrains Mono (variable weight; Inter also varies in optical size). */
export function fleetFontFaceCSS(): string {
  const face = (family: string, url: string, style: string, weights: string) =>
    `@font-face { font-family: "${family}"; src: url("${url}") format("woff2"); font-style: ${style}; font-weight: ${weights}; font-display: block; }`;
  return [
    face('Inter', fleetURLs.inter, 'normal', '100 900'), face('Inter', fleetURLs.interItalic, 'italic', '100 900'),
    face('JetBrains Mono', fleetURLs.mono, 'normal', '100 800'), face('JetBrains Mono', fleetURLs.monoItalic, 'italic', '100 800'),
  ].join('\n');
}

type Style = 'normal' | 'italic';
type SystemFace = { file: string; axes: Record<string, readonly number[]> };
type FallbackFace = { file: string; sizeAdjust: number; ascentOverride: number; descentOverride: number; lineGapOverride: number };
type FallbackFamily = { faces: Partial<Record<Style, FallbackFace>> };

/** The real iOS fonts' URLs, per family ("SF UI", "SF UI Rounded", "SF UI Mono", "New York") and style. */
export type SystemFontURLs = Partial<Record<string, Partial<Record<Style, string>>>>;

const pct = (n: number) => `${Math.round(n * 100000) / 1000}%`;

/** The @font-face rules for the kit's open fallback. */
export function fallbackFontFaceCSS(): string {
  const rules: string[] = [];
  for (const [family, f] of Object.entries(fallbackFonts.families as unknown as Record<string, FallbackFamily>)) {
    for (const [style, face] of Object.entries(f.faces) as [Style, FallbackFace][]) {
      rules.push(`@font-face { font-family: "${family}"; src: url("${fallbackURLs[face.file]}") format("woff2"); font-style: ${style}; font-weight: 1 1000; `
        + `size-adjust: ${pct(face.sizeAdjust)}; ascent-override: ${pct(face.ascentOverride)}; descent-override: ${pct(face.descentOverride)}; line-gap-override: ${pct(face.lineGapOverride)}; font-display: block; }`);
    }
  }
  return rules.join('\n');
}

/** The @font-face rules for the real iOS fonts at `urls`. */
export function systemFontFaceCSS(urls: SystemFontURLs): string {
  const rules: string[] = [];
  for (const [family, styles] of Object.entries(fonts.families as unknown as Record<string, Partial<Record<Style, SystemFace>>>)) {
    for (const [style, face] of Object.entries(styles) as [Style, SystemFace][]) {
      const url = urls[family]?.[style];
      if (!url) continue;
      const [min, , max] = face.axes.wght ?? [400, 400, 400];
      rules.push(`@font-face { font-family: "${family}"; src: url("${url}") format("woff2"); font-style: ${style}; font-weight: ${min} ${max}; font-display: block; }`);
    }
  }
  return rules.join('\n');
}

const style = (doc: Document, id: string, css: string, first: boolean) => {
  let el = doc.head.querySelector<HTMLStyleElement>(`style[data-uikit-lit="${id}"]`);
  if (!el) {
    el = doc.createElement('style');
    el.dataset.uikitLit = id;
    if (first) doc.head.prepend(el); else doc.head.append(el);
  }
  el.textContent = css;
};

let registeredURLs: SystemFontURLs | null = null;
/** Whether the real iOS fonts are registered (otherwise the kit renders with its open fallback). */
export const hasSystemFonts = () => registeredURLs !== null;

/**
 * Registers the real iOS fonts (apple-assets/fonts.register.ts calls this). From then on every font stack resolves to
 * them, and the fallback's tracking correction switches off (`--ui-font-fallback: 0`).
 */
export function registerSystemFonts(urls: SystemFontURLs, doc: Document | undefined = globalThis.document) {
  registeredURLs = { ...registeredURLs, ...urls };
  if (!doc?.head) return;
  style(doc, 'system-fonts', systemFontFaceCSS(registeredURLs), true);
  style(doc, 'system-fonts-active', ':root { --ui-font-fallback: 0; }', false);
}

/** Registers the kit's open fallback on the document (idempotent; runs when the kit loads). */
export function registerFallbackFonts(doc: Document | undefined = globalThis.document) {
  if (!doc?.head || doc.head.querySelector('style[data-uikit-lit="fallback-fonts"]')) return;
  style(doc, 'fallback-fonts', `${fleetFontFaceCSS()}\n${fallbackFontFaceCSS()}`, true);
}

/**
 * Loads every face in use (the real fonts when registered, else the fallback), resolving when they are ready: for
 * code that must not draw a frame in another font (screenshots, canvas measurement). Text in the DOM doesn't need
 * it: font-display: block holds text until its font arrives.
 */
export async function loadSystemFonts(doc: Document | undefined = globalThis.document): Promise<void> {
  if (!doc?.fonts) return;
  registerFallbackFonts(doc);
  const families = registeredURLs
    ? Object.entries(registeredURLs).flatMap(([family, styles]) => Object.keys(styles ?? {}).map((s) => [family, s] as const))
    : Object.entries(fallbackFonts.families as unknown as Record<string, FallbackFamily>).flatMap(([family, f]) => Object.keys(f.faces).map((s) => [family, s] as const));
  await Promise.all([['Inter', 'normal'], ['Inter', 'italic'], ['JetBrains Mono', 'normal'], ['JetBrains Mono', 'italic']].map(([family, s]) => doc.fonts.load(`${s === 'italic' ? 'italic ' : ''}17px "${family}"`)));
  await Promise.all(families.map(([family, s]) => doc.fonts.load(`${s === 'italic' ? 'italic ' : ''}17px "${family}"`)));
}

registerFallbackFonts();
