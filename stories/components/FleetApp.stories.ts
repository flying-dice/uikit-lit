import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import base from '../../src/assets/styles/fleet-base.css?raw';
import list from '../../src/assets/styles/fleet-list.css?raw';
import toolbar from '../../src/assets/styles/fleet-toolbar.css?raw';

/**
 * The Fleet app layer for framework-owned browser apps: `fleet-base` (the look the approved NeoCloud cards share, the
 * kit recipes' hooks and a base layer) and the recipes it feeds. The example renders in its own frame,
 * because the base layer styles the whole document.
 */
const meta: Meta = { title: 'Components/Fleet app layer', tags: ['autodocs'] };
export default meta;

const markup = `<ui-window tint-color="light-dark(#00636c, #87d7d9)" draws-system-chrome="false"><main style="display:grid;gap:16px;padding:8px 16px 24px">
  <header class="ui-title-bar"><h1 class="ui-title-bar-title">Service</h1></header>
  <ul class="ui-list ui-list--grouped ui-list--grouped-media">
    <li><button class="ui-list-row ui-list-row--media" type="button" aria-current="true">
      <span class="ui-list-icon-tile ui-list-icon-tile--tinted" data-tone="red" style="--ui-icon-tile-size:36px"></span>
      <span class="ui-list-content"><span class="ui-list-headline"><span class="ui-list-title">index-worker</span>
        <span class="ui-pill" data-tone="red">Failed</span></span>
        <span class="ui-list-subtitle">Refreshes the workspace search index.</span>
        <span class="ui-list-footnote ui-list-secondary"><span><span class="ui-list-state" data-tone="red">Failed</span> · Exited with code 1</span></span></span>
    </button></li>
  </ul>
  <div class="ui-action-bar">
    <button class="ui-action-button ui-action-button--prominent" type="button">Start</button>
    <button class="ui-action-button" type="button">Restart</button>
  </div>
  <section class="ui-section">
    <h2 class="ui-section-header">Settings</h2>
    <ul class="ui-list ui-list--inset-grouped">
      <li class="ui-list-row"><span class="ui-list-content">Start Automatically</span><span>Yes</span></li>
    </ul>
    <p class="ui-section-footer">This service manager does not change these settings.</p>
  </section>
  <section class="ui-section">
    <h2 class="ui-section-header">Definition</h2>
    <dl class="ui-list ui-list--inset-grouped">
      <div class="ui-list-row ui-list-row--value"><dt class="ui-list-key">Program</dt><dd class="ui-list-value ui-list-value--mono">/opt/atlas/index-worker</dd></div>
      <div class="ui-list-row ui-list-row--value"><dt class="ui-list-key">Runs As</dt><dd class="ui-list-value">workspace</dd></div>
    </dl>
  </section>
</main></ui-window>`;

export const FleetAppLayer: StoryObj<{ appearance: 'light' | 'dark' }> = {
  name: 'Fleet app base, sections, values, states and actions',
  args: { appearance: 'light' },
  argTypes: { appearance: { control: 'inline-radio', options: ['light', 'dark'], description: 'color-scheme of the frame' } },
  parameters: {
    docs: {
      description: {
        story: `Import the base first, then the recipes the app uses. Give the window the accent from the app's approved card.

\`\`\`js
import 'uikit-lit/styles/fleet-base';
import 'uikit-lit/styles/fleet-list';
import 'uikit-lit/styles/fleet-toolbar';
\`\`\`

\`\`\`html
<ui-window tint-color="light-dark(#00636c, #87d7d9)">
  <header class="ui-title-bar"><h1 class="ui-title-bar-title">Service</h1></header>
  <span class="ui-pill" data-tone="green">Running</span>
  <span class="ui-list-icon-tile ui-list-icon-tile--tinted" data-tone="red"></span>
  <div class="ui-action-bar"><button class="ui-action-button ui-action-button--prominent">Start</button>
    <button class="ui-action-button">Restart</button></div>
  <section class="ui-section">
    <h2 class="ui-section-header">Settings</h2>
    <ul class="ui-list ui-list--inset-grouped">
      <li class="ui-list-row"><span class="ui-list-content">Start Automatically</span><span class="ui-list-secondary">Yes</span></li>
    </ul>
  </section>
  <dl class="ui-list ui-list--inset-grouped">
    <div class="ui-list-row ui-list-row--value"><dt class="ui-list-key">Program</dt><dd class="ui-list-value ui-list-value--mono">/usr/sbin/nginx</dd></div>
  </dl>
</ui-window>
\`\`\`

Give pills, tinted tiles and state words a tone with \`data-tone\` (green, red, orange, purple, gray); without one they take the tint. Size tiles with \`--ui-icon-tile-size\` and pane widths with \`--ui-workspace-*-width\`.`,
      },
    },
  },
  render: (a) => html`<iframe title="Fleet app layer" style="width:402px;height:640px;border:0;border-radius:12px"
    srcdoc=${`<!doctype html><style>${base}${list}${toolbar}:root{color-scheme:${a.appearance}}</style>${markup}`}></iframe>`,
};
