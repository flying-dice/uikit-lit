import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import { screen } from '../support/device';

/** UIToolbar: a bar of bar-button items, usually at the bottom of a screen. */
const meta: Meta = { title: 'Components/Toolbar', tags: ['autodocs'] };
export default meta;

export const Toolbar: StoryObj<{ appearance: string }> = {
  name: 'Toolbar (UIToolbar)',
  args: { appearance: 'default' },
  argTypes: { appearance: { control: 'inline-radio', options: ['default', 'opaque', 'transparent'], description: 'UIToolbarAppearance background' } },
  parameters: {
    docs: {
      description: {
        story: `A bar of \`ui-bar-button-item\`s (\`setItems\`). Spaces share what is left, so trash / flexible space / action / flexible space / compose centres the action. Usage:

\`\`\`html
<ui-toolbar bar-position="bottom">
  <ui-bar-button-item system-item="trash"></ui-bar-button-item>
  <ui-bar-button-item system-item="flexibleSpace"></ui-bar-button-item>
  <ui-bar-button-item system-item="action"></ui-bar-button-item>
  <ui-bar-button-item system-item="flexibleSpace"></ui-bar-button-item>
  <ui-bar-button-item system-item="compose"></ui-bar-button-item>
</ui-toolbar>
\`\`\``,
      },
    },
  },
  render: (a) => screen('Toolbar', html`<ui-toolbar bar-position="bottom" appearance=${a.appearance}>
    <ui-bar-button-item system-item="trash"></ui-bar-button-item>
    <ui-bar-button-item system-item="flexibleSpace"></ui-bar-button-item>
    <ui-bar-button-item system-item="action"></ui-bar-button-item>
    <ui-bar-button-item system-item="flexibleSpace"></ui-bar-button-item>
    <ui-bar-button-item system-item="compose"></ui-bar-button-item>
  </ui-toolbar>`),
};

export const BarButtonItemSystemItems: StoryObj<{ systemItem: string; itemStyle: string }> = {
  name: 'Bar button item (UIBarButtonItem system items)',
  args: { systemItem: 'action', itemStyle: 'plain' },
  argTypes: {
    systemItem: { control: 'select', options: ['done', 'cancel', 'edit', 'save', 'add', 'compose', 'reply', 'action', 'organize', 'bookmarks', 'search', 'refresh', 'stop', 'camera', 'trash', 'play', 'pause', 'rewind', 'fastForward', 'undo', 'redo', 'close'], description: 'UIBarButtonItem.SystemItem' },
    itemStyle: { control: 'inline-radio', options: ['plain', 'done'], description: 'UIBarButtonItem.style' },
  },
  parameters: {
    docs: {
      description: {
        story: `A system item shows its localized title (done, cancel, edit, save) or its SF Symbol (add, action, trash, ...). Symbols sit on the bar's text baseline, as in UIKit. Usage:

\`\`\`ts
const item = new UIBarButtonItem({ systemItem: 'action' });   // UIBarButtonItem(barButtonSystemItem: .action, ...)
item.addEventListener('primaryActionTriggered', () => share());
viewController.append(item); item.slot = 'trailing-items';   // right bar button item
// UIBarButtonItem.flexibleSpace() / .fixedSpace(8) space a toolbar
\`\`\``,
      },
    },
  },
  render: (a) => screen('Bar button item', html`<ui-toolbar bar-position="bottom">
    <ui-bar-button-item system-item=${a.systemItem} item-style=${a.itemStyle}></ui-bar-button-item>
    <ui-bar-button-item system-item="flexibleSpace"></ui-bar-button-item>
    <ui-bar-button-item system-item="add"></ui-bar-button-item>
  </ui-toolbar>`),
};

export const BarButtonItemMenu: StoryObj = {
  name: 'Bar button item with a menu (UIBarButtonItem image + menu, primaryAction + menu)',
  parameters: {
    docs: {
      description: {
        story: `\`menu\` alone: a tap shows the menu. With a \`primaryAction\` too: a tap performs the action, a 0.5 s press shows the menu. The item is drawn dimmed while its menu is up. Usage:

\`\`\`ts
const more = new UIBarButtonItem({ image: 'ellipsis.circle', menu: new UIMenu({ children: [new UIAction({ title: 'Edit Project...', image: 'pencil', handler: edit })] }) });
const add = new UIBarButtonItem({ systemItem: 'add', primaryAction: new UIAction({ title: 'New Issue', handler: newIssue }), menu });
\`\`\``,
      },
    },
  },
  render: () => screen('Bar button item with a menu', html`<ui-toolbar bar-position="bottom">
    <ui-bar-button-item id="bbi-menu" image="ellipsis.circle"></ui-bar-button-item>
    <ui-bar-button-item system-item="flexibleSpace"></ui-bar-button-item>
    <ui-bar-button-item system-item="add"></ui-bar-button-item>
  </ui-toolbar>`),
};

export const BarButtonItemTitleOnly: StoryObj = {
  name: 'Title-only items and flexibleSpace',
  parameters: {
    docs: {
      description: {
        story: `Title items take their title's width plus padding; \`flexibleSpace\` items share the remaining width. Usage:

\`\`\`ts
toolbar.setItems([new UIBarButtonItem({ title: 'Move' }), UIBarButtonItem.flexibleSpace(), new UIBarButtonItem({ title: 'Priority' }), UIBarButtonItem.flexibleSpace(), new UIBarButtonItem({ systemItem: 'trash' })]);
\`\`\``,
      },
    },
  },
  render: () => screen('Title-only items', html`<ui-toolbar bar-position="bottom">
    <ui-bar-button-item title="Move"></ui-bar-button-item>
    <ui-bar-button-item system-item="flexibleSpace"></ui-bar-button-item>
    <ui-bar-button-item title="Priority"></ui-bar-button-item>
    <ui-bar-button-item system-item="flexibleSpace"></ui-bar-button-item>
    <ui-bar-button-item system-item="trash"></ui-bar-button-item>
  </ui-toolbar>`),
};
