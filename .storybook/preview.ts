/// <reference types="vite/client" />
import type { Preview } from '@storybook/web-components-vite';
import 'uikit-lit';
// Opt-in Fleet theme (CSS only): applies to a window with theme="fleet" (toolbar → Theme).
import '../src/themes/fleet.css';
import { loadSystemFonts } from 'uikit-lit';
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
    theme: {
      description: 'Theme (UIKit, or the opt-in Fleet restyle)',
      toolbar: { title: 'Theme', icon: 'paintbrush', dynamicTitle: true, items: [{ value: 'uikit', title: 'UIKit' }, { value: 'fleet', title: 'Fleet' }] },
    },
    zoom: {
      description: 'Zoom',
      toolbar: { title: 'Zoom', icon: 'zoom', dynamicTitle: true, items: [{ value: 'fit', title: 'Fit' }, { value: '0.5', title: '50%' }, { value: '0.75', title: '75%' }, { value: '1', title: '100%' }] },
    },
  },
  initialGlobals: { device: 'iphone-16-pro', appearance: 'light', theme: 'uikit', zoom: 'fit' },
};
export default preview;
