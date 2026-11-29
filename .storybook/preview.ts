/// <reference types="vite/client" />
import type { Preview } from '@storybook/web-components-vite';
import 'uikit-lit';
import { contentSizeCategories, loadSystemFonts } from 'uikit-lit';
import { withDevice, deviceKeys } from '../stories/support/device';

// Apple's SF Symbols and SF fonts, when extracted on this machine (apple-assets/, git-ignored; README → Apple assets).
// Matches nothing in a checkout without them, which runs on the open alternatives.
import.meta.glob('../apple-assets/*.register.ts', { eager: true });
const fonts = loadSystemFonts();

const preview: Preview = {
  decorators: [withDevice],
  // Stories render once the system fonts (Apple's or the open fallback) have loaded, never in a browser default.
  loaders: [async () => { await fonts; return {}; }],
  parameters: {
    layout: 'centered',
    controls: { expanded: true },
    options: { storySort: { order: ['Introduction', 'Simulator', 'Apps', 'Foundations', 'Components', 'Fixtures'] } },
  },
  globalTypes: {
    device: {
      description: 'Simulated device',
      toolbar: { title: 'Device', icon: 'mobile', dynamicTitle: true, items: Object.entries(deviceKeys).map(([value, title]) => ({ value, title })) },
    },
    appearance: {
      description: 'userInterfaceStyle',
      toolbar: { title: 'Appearance', icon: 'mirror', dynamicTitle: true, items: [{ value: 'light', title: 'Light' }, { value: 'dark', title: 'Dark' }] },
    },
    contentSize: {
      description: 'preferredContentSizeCategory (Dynamic Type)',
      toolbar: { title: 'Text size', icon: 'grow', dynamicTitle: true, items: contentSizeCategories.map((c) => ({ value: c, title: c })) },
    },
    contrast: {
      description: 'accessibilityContrast (Increase Contrast)',
      toolbar: { title: 'Contrast', icon: 'contrast', dynamicTitle: true, items: [{ value: 'normal', title: 'Normal' }, { value: 'high', title: 'High contrast' }] },
    },
    zoom: {
      description: 'Zoom',
      toolbar: { title: 'Zoom', icon: 'zoom', dynamicTitle: true, items: [{ value: 'fit', title: 'Fit' }, { value: '0.5', title: '50%' }, { value: '0.75', title: '75%' }, { value: '1', title: '100%' }] },
    },
  },
  initialGlobals: { device: 'iphone-16-pro', appearance: 'light', contentSize: 'large', contrast: 'normal', zoom: 'fit' },
};
export default preview;
