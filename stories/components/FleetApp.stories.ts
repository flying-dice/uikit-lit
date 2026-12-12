import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import base from '../../src/assets/styles/fleet-base.css?raw';
import list from '../../src/assets/styles/fleet-list.css?raw';
import toolbar from '../../src/assets/styles/fleet-toolbar.css?raw';
import workspace from '../../src/assets/styles/fleet-workspace.css?raw';
import dialog from '../../src/assets/styles/fleet-dialog.css?raw';
import skeleton from '../../src/assets/styles/fleet-skeleton.css?raw';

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

const plainMarkup = `<ui-window tint-color="light-dark(#00c3d0, #00d2e0)" draws-system-chrome="false">
  <section class="ui-workspace-list ui-workspace-list--plain" style="height:100dvh;padding:16px">
    <ul class="ui-list ui-list--grouped ui-list--grouped-media" style="--ui-icon-tile-size:34px">
      <li><button class="ui-list-row ui-list-row--media" type="button" aria-current="true">
        <span class="ui-list-icon-tile ui-list-icon-tile--tinted"></span>
        <span class="ui-list-content"><span class="ui-list-title">archive.example.test</span>
          <span class="ui-list-footnote ui-list-secondary"><span class="ui-list-value--mono">192.0.2.10</span></span></span></button></li>
      <li><button class="ui-list-row ui-list-row--media" type="button">
        <span class="ui-list-icon-tile ui-list-icon-tile--tinted"></span>
        <span class="ui-list-content"><span class="ui-list-title">gateway.example.test</span>
          <span class="ui-list-footnote ui-list-secondary"><span class="ui-list-value--mono">192.0.2.1</span></span></span></button></li>
    </ul>
  </section>
  <div role="status"><p class="ui-toast"><span>Deleted gateway.example.test at 192.0.2.1</span>
    <button class="ui-toast-action" type="button">Undo</button></p></div>
</ui-window>`;

export const FleetPlainListAndToast: StoryObj<{ appearance: 'light' | 'dark' }> = {
  name: 'Plain list pane, media separators and a toast',
  args: { appearance: 'light' },
  argTypes: { appearance: { control: 'inline-radio', options: ['light', 'dark'], description: 'color-scheme of the frame' } },
  parameters: {
    docs: {
      description: {
        story: `A list pane drawn white between grey panes (DNS, Keychain, Skills, Telemetry), its search field on the canvas;
media-row separators that start at the text column for the list's tile size; and the prototypes' toast with an Undo action.

\`\`\`js
import 'uikit-lit/styles/fleet-workspace';
import 'uikit-lit/styles/fleet-dialog';
\`\`\`

\`\`\`html
<section class="ui-workspace-list ui-workspace-pane ui-workspace-list--plain">
  <ul class="ui-list ui-list--grouped ui-list--grouped-media" style="--ui-icon-tile-size: 34px">…</ul>
</section>
<div role="status"><p class="ui-toast"><span>Deleted gateway.example.test</span>
  <button class="ui-toast-action" type="button">Undo</button></p></div>
\`\`\``,
      },
    },
  },
  render: (a) => html`<iframe title="Plain list pane and toast" style="width:402px;height:420px;border:0;border-radius:12px"
    srcdoc=${`<!doctype html><style>${base}${list}${toolbar}${workspace}${dialog}:root{color-scheme:${a.appearance}}</style>${plainMarkup}`}></iframe>`,
};

const notesMarkup = `<ui-window tint-color="light-dark(#764800, #ffcb71)" draws-system-chrome="false">
  <main class="ui-workspace ui-workspace--two-pane" style="height:100dvh">
    <section class="ui-workspace-list ui-workspace-pane">
      <header class="ui-title-bar ui-title-bar--centered">
        <button class="ui-toolbar-icon ui-toolbar-icon--glass ui-workspace-toggle" type="button" aria-label="Show Folders"></button>
        <h1 class="ui-title-bar-title">All Notes</h1>
      </header>
      <div class="ui-workspace-scroll"></div>
      <footer style="display:flex;justify-content:space-between;padding:8px 12px 14px">
        <span class="ui-toolbar-capsule ui-toolbar-icon--glass">6 Notes</span>
        <button class="ui-toolbar-icon ui-toolbar-icon--glass" type="button" aria-label="New Note"></button>
      </footer>
    </section>
    <section class="ui-workspace-detail ui-workspace-detail--plain ui-workspace-pane">
      <header class="ui-title-bar ui-title-bar--centered">
        <h2 class="ui-title-bar-title">Note</h2>
        <div class="ui-title-bar-actions"><button class="ui-toolbar-icon ui-toolbar-icon--glass" type="button" aria-label="Note actions"></button></div>
      </header>
    </section>
  </main>
</ui-window>`;

export const FleetCentredBarCapsuleAndReadingPane: StoryObj<{ appearance: 'light' | 'dark' }> = {
  name: 'Centred bar title, status capsule and a reading pane',
  args: { appearance: 'light' },
  argTypes: { appearance: { control: 'inline-radio', options: ['light', 'dark'], description: 'color-scheme of the frame' } },
  parameters: {
    docs: {
      description: {
        story: `A navigation bar's inline title centred whatever stands beside it (Notes, Todos, Agents; the Projects, Pages,
Skills and Notebooks phones), a short status in the round glass at a pane's foot (Notes' note count), and a reading pane
on white beside the grouped list (Notes, Notebooks, Skills, Pages, Agents).

\`\`\`html
<header class="ui-title-bar ui-title-bar--centered">
  <button class="ui-toolbar-icon ui-toolbar-icon--glass ui-workspace-toggle" aria-label="Show Folders">…</button>
  <h1 class="ui-title-bar-title">All Notes</h1>
  <div class="ui-title-bar-actions">…</div>
</header>
<span class="ui-toolbar-capsule ui-toolbar-icon--glass">6 Notes</span>
<section class="ui-workspace-detail ui-workspace-detail--plain ui-workspace-pane">…</section>
\`\`\``,
      },
    },
  },
  render: (a) => html`<iframe title="Centred bar title, status capsule and reading pane" style="width:720px;height:420px;border:0;border-radius:12px"
    srcdoc=${`<!doctype html><style>${base}${list}${toolbar}${workspace}:root{color-scheme:${a.appearance}}</style>${notesMarkup}`}></iframe>`,
};

const skeletonRow = (title: number, footnote: number) => `<li><div class="ui-list-row ui-list-row--media">
        <span class="ui-list-icon-tile ui-skeleton-tile"></span>
        <span class="ui-list-content"><span class="ui-list-title"><span class="ui-skeleton-text" style="--ui-skeleton-width:${title}%"></span></span>
          <span class="ui-list-footnote"><span class="ui-skeleton-text" style="--ui-skeleton-width:${footnote}%"></span></span></span></div></li>`;
const skeletonMarkup = `<ui-window tint-color="light-dark(#6155f5, #b8aefc)" draws-system-chrome="false">
  <section class="ui-workspace-list ui-workspace-pane" style="height:100dvh;--ui-icon-tile-size:34px;--ui-list-media-row-min-height:48px;--ui-list-media-row-padding:4px 10px">
    <header class="ui-title-bar"><h1 class="ui-title-bar-title">Agents</h1></header>
    <div class="ui-workspace-scroll ui-sidebar-content">
      <div class="ui-skeleton" aria-busy="true">
        <p class="ui-visually-hidden" role="status">Loading agents</p>
        <ul class="ui-list ui-list--plain ui-list--spaced" aria-hidden="true">${skeletonRow(60, 80)}${skeletonRow(45, 70)}${skeletonRow(55, 60)}</ul>
      </div>
    </div>
  </section>
</ui-window>`;

export const FleetLoadingSkeleton: StoryObj<{ appearance: 'light' | 'dark' }> = {
  name: 'Loading skeleton rows',
  args: { appearance: 'light' },
  argTypes: { appearance: { control: 'inline-radio', options: ['light', 'dark'], description: 'color-scheme of the frame' } },
  parameters: {
    docs: {
      description: {
        story: `While a pane's data loads, draw the rows it will show (the real row recipes on a \`div\`) with placeholders where
the text, glyphs and tiles go, so the real rows take the same boxes. The region is busy, says once what is loading, and hides
its placeholders. The shine stops under reduced motion.

\`\`\`js
import 'uikit-lit/styles/fleet-skeleton';
\`\`\`

\`\`\`html
<div class="ui-skeleton" aria-busy="true">
  <p class="ui-visually-hidden" role="status">Loading agents</p>
  <ul class="ui-list ui-list--plain" aria-hidden="true">
    <li><div class="ui-list-row ui-list-row--media"><span class="ui-list-icon-tile ui-skeleton-tile"></span>
      <span class="ui-list-content"><span class="ui-list-title"><span class="ui-skeleton-text" style="--ui-skeleton-width: 60%"></span></span>
        <span class="ui-list-footnote"><span class="ui-skeleton-text" style="--ui-skeleton-width: 80%"></span></span></span></div></li>
  </ul>
</div>
\`\`\``,
      },
    },
  },
  render: (a) => html`<iframe title="Loading skeleton rows" style="width:320px;height:360px;border:0;border-radius:12px"
    srcdoc=${`<!doctype html><style>${base}${list}${toolbar}${workspace}${skeleton}:root{color-scheme:${a.appearance}}</style>${skeletonMarkup}`}></iframe>`,
};
