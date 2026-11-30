import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { devices } from 'uikit-lit';
import { deviceFor, type DeviceGlobals } from './support/device';

/**
 * Framework7 v8 prototypes of the same apps as Apps, to judge whether Framework7 could replace the kit. Each app is a
 * self-contained HTML file (stories/framework7/*.html, served at framework7/), loaded in an iframe that fills the
 * toolbar's device. Its query string (dark, idiom, safeTop, safeBottom) is documented at the top of each file.
 */
const meta: Meta = { title: 'Framework7' };
export default meta;

/** An iframe filling the device screen; a relative URL, so it works under the GitHub Pages subpath. */
const app = (file: string): StoryObj => ({
  render: (_args, ctx) => {
    const g = ctx.globals as DeviceGlobals;
    const d = devices[deviceFor(g.device)];
    const query = new URLSearchParams({
      dark: g.appearance === 'dark' ? '1' : '0', idiom: d.idiom, safeTop: String(d.safeTop), safeBottom: String(d.safeBottom),
    });
    const frame = document.createElement('iframe');
    frame.title = `Framework7 ${file}`;
    frame.src = `framework7/${file}.html?${query}`;
    frame.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0;background:transparent';
    return frame;
  },
});

export const Projects = app('projects');
export const Settings = app('settings');
