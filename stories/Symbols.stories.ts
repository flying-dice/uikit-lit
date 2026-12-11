import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import { unsafeHTML } from 'lit/directives/unsafe-html.js';
import { UIImage, UIImageSymbolConfiguration, sfSymbolNames, systemSymbolSource } from 'uikit-lit';
import flag from '@phosphor-icons/core/assets/fill/flag-fill.svg?raw';

/**
 * Every bundled SF Symbol, at UIKit's measured size for the weight and scale chosen in the controls (the dotted box is
 * UIImage.size). With Apple's outlines extracted on this machine (`npm run symbols:extract`, git-ignored), they're
 * Apple's; otherwise the open glyphs (Framework7 Icons / Phosphor) fitted to the same geometry.
 */
const meta: Meta = { title: 'Foundations/Symbols', parameters: { deviceFrame: false, layout: 'padded' } };
export default meta;

const weights = ['ultraLight', 'thin', 'light', 'regular', 'medium', 'semibold', 'bold', 'heavy', 'black'] as const;

export const AllSymbols: StoryObj<{ pointSize: number; weight: (typeof weights)[number]; scale: 'small' | 'medium' | 'large'; filter: string }> = {
  args: { pointSize: 24, weight: 'regular', scale: 'medium', filter: '' },
  argTypes: {
    pointSize: { control: { type: 'range', min: 9, max: 96, step: 1 } },
    weight: { control: 'select', options: weights, description: 'UIImage.SymbolWeight' },
    scale: { control: 'inline-radio', options: ['small', 'medium', 'large'], description: 'UIImage.SymbolScale' },
  },
  render: (a) => {
    const config = UIImageSymbolConfiguration.withPointSize(a.pointSize, a.weight, a.scale);
    const names = sfSymbolNames().filter((n) => n.includes(a.filter)).sort();
    const source = systemSymbolSource() === 'apple'
      ? "Apple's SF Symbols (extracted on this machine)"
      : 'Open glyphs (Framework7 Icons, Phosphor) at SF Symbols geometry. Run `npm run symbols:extract` on a Mac for the real ones.';
    return html`
      <div style="font: 13px -apple-system, system-ui, sans-serif; color: #3c3c43; margin-bottom: 12px">${names.length} symbols · ${source}</div>
      <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(132px, 1fr)); gap: 8px; font: 11px -apple-system, system-ui, sans-serif">
        ${names.map((n) => {
          const r = UIImage.renderSymbol(n, config);
          return html`<div style="border: 1px solid #e5e5ea; border-radius: 8px; padding: 10px 6px 6px; text-align: center">
            <div style="height: ${Math.max(40, a.pointSize * 1.7)}px; display: flex; align-items: center; justify-content: center">
              <span style="outline: 1px dotted #ff9f9a; line-height: 0; color: #000">${unsafeHTML(r?.svg ?? '')}</span>
            </div>
            <div style="color: #8e8e93; overflow: hidden; text-overflow: ellipsis; white-space: nowrap" title=${n}>${n}</div>
          </div>`;
        })}
      </div>`;
  },
};

export const BundledSymbol: StoryObj = {
  parameters: { docs: { description: { story: 'Register a trusted SVG import by filename or a custom name with UIImage.registerBundledSvgSymbols.' } } },
  render: () => {
    UIImage.registerBundledSvgSymbols({ 'demo-flag': flag });
    const symbol = UIImage.renderSymbol('demo-flag', UIImageSymbolConfiguration.withPointSize(24));
    return html`<span style="color: #006970" data-testid="bundled-symbol">${unsafeHTML(symbol?.svg ?? '')}</span>`;
  },
};
