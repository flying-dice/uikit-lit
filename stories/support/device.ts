/**
 * The simulated device for stories: a `<ui-window>` with the toolbar's device and appearance.
 * Stories return their content (a view controller, or any view); the decorator puts it in the window. Stories that
 * build their own window (fixtures, the simulator) set `parameters.deviceFrame = false`.
 */
import { html, nothing, type TemplateResult } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';
import type { Decorator } from '@storybook/web-components-vite';
import { devices } from 'uikit-lit';

export type DeviceName = keyof typeof devices;

/** Toolbar keys → devices (Storybook's URL globals don't allow the parentheses in device names). */
export const deviceKeys: Record<string, DeviceName> = {
  'iphone-16-pro': 'iPhone 16 Pro', 'iphone-16-pro-max': 'iPhone 16 Pro Max', 'iphone-se': 'iPhone SE (3rd generation)',
  'ipad-pro-13': 'iPad Pro 13-inch (M4)', 'ipad-pro-11': 'iPad Pro 11-inch (M4)', 'ipad-mini': 'iPad mini (A17 Pro)',
};
export const deviceFor = (key: string): DeviceName => deviceKeys[key] ?? 'iPhone 16 Pro';

export interface DeviceGlobals {
  /** A key of deviceKeys. */
  device: string;
  appearance: 'light' | 'dark';
  /** 'fleet' applies the opt-in Fleet stylesheet (src/themes/fleet.css); anything else is stock UIKit. */
  theme?: string;
  zoom: string;
}

export const withDevice: Decorator = (story, ctx) => {
  if (ctx.parameters.deviceFrame === false) return story();
  const g = ctx.globals as DeviceGlobals;
  const device = deviceFor(g.device);
  const zoom = g.zoom === 'fit' ? fitZoom(device) : Number(g.zoom) || 1;
  // Scale with a transform, not CSS `zoom`: iOS WebKit applies its minimum font size to zoomed text (but not to the
  // zoomed line heights), so lines collide. The wrapper is sized to the scaled box so layout space matches.
  const d = devices[device];
  const w = d.width + 40, h = d.height + 40;
  return html`<div style="width:${w * zoom}px;height:${h * zoom}px">
    <div style="width:${w}px;height:${h}px;transform:scale(${zoom});transform-origin:top left">
      <ui-window device=${device} user-interface-style=${g.appearance} theme=${ifDefined(g.theme === 'fleet' ? 'fleet' : undefined)} bezel>${story()}</ui-window></div></div>`;
};

/** A zoom that fits the device in the canvas. */
export function fitZoom(device: DeviceName): number {
  const d = devices[device];
  const w = globalThis.innerWidth || 1200, h = globalThis.innerHeight || 900;
  return Math.min(1, (w - 48) / (d.width + 40), (h - 48) / (d.height + 40));
}

/**
 * A screen for a component story: a navigation controller with a titled view controller on a grouped background, the
 * component laid out by a stack view with the layout margins (no story CSS).
 */
export function screen(title: string, content: TemplateResult | HTMLElement | typeof nothing, options: { large?: boolean; grouped?: boolean } = {}) {
  return html`<ui-navigation-controller ?prefers-large-titles=${options.large ?? true}>
    <ui-view-controller title=${title} view-background-color=${options.grouped === false ? 'systemBackground' : 'systemGroupedBackground'}>
      <ui-stack-view axis="vertical" spacing="16" alignment="fill" layout-margins-relative-arrangement>${content}</ui-stack-view>
    </ui-view-controller>
  </ui-navigation-controller>`;
}
