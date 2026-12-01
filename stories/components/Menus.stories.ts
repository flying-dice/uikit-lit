import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';
import { ref } from 'lit/directives/ref.js';
import { menu, action, UIMenu, UIDeferredMenuElement, UIContextMenuConfiguration, UICollectionView, UICollectionViewCompositionalLayout, UICollectionLayoutListConfiguration, UICollectionViewDiffableDataSource, NSDiffableDataSourceSnapshot, UIListContentConfiguration } from 'uikit-lit';
import type { UIButton } from 'uikit-lit';
import { screen } from '../support/device';

/** UIMenu and UIAction: a pull-down menu from a button. */
const meta: Meta = { title: 'Components/Menu', tags: ['autodocs'] };
export default meta;

export const PullDownMenu: StoryObj<{ destructive: boolean; disabled: boolean }> = {
  name: 'Pull-down menu (UIMenu, UIAction)',
  args: { destructive: true, disabled: false },
  argTypes: {
    destructive: { control: 'boolean', description: 'UIMenuElement.Attributes.destructive on the last action' },
    disabled: { control: 'boolean', description: 'UIMenuElement.Attributes.disabled on the middle action' },
  },
  parameters: {
    docs: {
      description: {
        story: `A button that shows a pull-down menu of actions when tapped (\`showsMenuAsPrimaryAction\`). Usage:

\`\`\`ts
import { menu, action } from 'uikit-lit';

const button = document.createElement('ui-button');
button.configuration = 'plain';
button.title = 'Menu';
button.showsMenuAsPrimaryAction = true;
button.menu = menu({ children: [
  action({ title: 'Copy', image: 'doc.on.doc', handler: () => copy() }),
  action({ title: 'Share', image: 'square.and.arrow.up', attributes: ['disabled'] }),
  action({ title: 'Delete', image: 'trash', attributes: ['destructive'] }),
] });
window.append(button);
// or present it yourself: presentMenu(button.menu, button)
\`\`\``,
      },
    },
  },
  render: (a) => {
    const set = (el?: Element) => {
      const b = el as UIButton | undefined;
      if (!b) return;
      b.menu = menu({ children: [
        action({ title: 'Copy', image: 'doc.on.doc' }),
        action({ title: 'Share', image: 'square.and.arrow.up', attributes: a.disabled ? ['disabled'] : [] }),
        action({ title: 'Delete', image: 'trash', attributes: a.destructive ? ['destructive'] : [] }),
      ] });
    };
    return screen('Menu', html`<ui-button configuration="plain" title="Menu" shows-menu-as-primary-action ${ref(set)}></ui-button>`);
  },
};

export const DeferredMenuElement: StoryObj<{ cached: boolean; delayMs: number }> = {
  name: 'Deferred element (UIDeferredMenuElement, uncached)',
  args: { cached: false, delayMs: 800 },
  argTypes: {
    cached: { control: 'boolean', description: 'new UIDeferredMenuElement(provider) loads once; UIDeferredMenuElement.uncached(provider) asks every time the menu opens' },
    delayMs: { control: { type: 'number', min: 0, max: 3000, step: 100 }, description: 'How long the provider takes to call its completion; the menu shows a disabled "Loading…" row meanwhile' },
  },
  parameters: {
    docs: {
      description: {
        story: `A menu element whose children arrive when the menu opens. \`UIDeferredMenuElement.uncached\` runs the provider on every presentation
(an Assignee submenu that tracks who is currently in the project); \`new UIDeferredMenuElement(provider)\` runs it once and keeps the result. While an asynchronous
provider is pending the menu shows a disabled "Loading…" row. Usage:

\`\`\`ts
import { menu, action, UIDeferredMenuElement } from 'uikit-lit';

button.menu = menu({ children: [
  menu({ title: 'Type', children: [action({ title: 'Bug' }), action({ title: 'Task' })] }),
  UIDeferredMenuElement.uncached((completion) => {
    fetchPeople().then((people) => completion([menu({ title: 'Assignee', children: people.map((p) => action({ title: p.name })) })]));
  }),
] });
\`\`\``,
      },
    },
  },
  render: (a) => {
    let opened = 0;
    const set = (el?: Element) => {
      const b = el as UIButton | undefined;
      if (!b) return;
      const provider = (completion: (e: UIMenu['children']) => void) => {
        opened += 1;
        const people = ['Ada', 'Grace', 'Linus'].slice(0, 1 + (opened % 3));
        setTimeout(() => completion([menu({ title: 'Assignee', image: 'person.crop.circle', children: people.map((n) => action({ title: n })) })]), a.delayMs);
      };
      b.menu = menu({ children: [
        menu({ title: 'Type', image: 'square.on.circle', children: [action({ title: 'Bug' }), action({ title: 'Task' })] }),
        a.cached ? new UIDeferredMenuElement(provider) : UIDeferredMenuElement.uncached(provider),
      ] });
    };
    return screen('Deferred', html`<ui-button configuration="plain" title="Filter" shows-menu-as-primary-action ${ref(set)}></ui-button>`);
  },
};

export const ContextMenuConfiguration: StoryObj<{ withPreview: boolean }> = {
  name: 'Context menu (UIContextMenuConfiguration)',
  args: { withPreview: true },
  argTypes: { withPreview: { control: 'boolean', description: 'Give the configuration a previewProvider; without one the pressed row lifts and the menu attaches to it' } },
  parameters: {
    docs: {
      description: {
        story: `Long-press (0.5 s) or right-click a row. \`contextMenuConfigurationForItemsAt\` returns a \`UIContextMenuConfiguration\` with an optional
\`previewProvider\` and an \`actionProvider\`. Usage:

\`\`\`ts
import { menu, action, UIContextMenuConfiguration } from 'uikit-lit';

collectionView.delegate = {
  contextMenuConfigurationForItemsAt: (_cv, [indexPath]) => new UIContextMenuConfiguration({
    previewProvider: () => makePreview(indexPath),          // optional
    actionProvider: () => menu({ children: [
      action({ title: 'New Issue', image: 'plus' }),
      action({ title: 'Archive Project', image: 'archivebox' }),
    ] }),
  }),
};
\`\`\``,
      },
    },
  },
  render: (a) => {
    const names = ['Mobile App', 'Website Relaunch', 'Home Renovation'];
    const config = new UICollectionLayoutListConfiguration('insetGrouped');
    const cv = document.createElement('ui-collection-view');
    cv.scrolls = false;
    cv.collectionViewLayout = UICollectionViewCompositionalLayout.list(config);
    const reg = new UICollectionView.CellRegistration<HTMLElement & { contentConfiguration: UIListContentConfiguration }, string>((cell, _ip, name) => {
      const c = UIListContentConfiguration.cell();
      c.text = name;
      cell.contentConfiguration = c;
    });
    const ds = new UICollectionViewDiffableDataSource<string, string>(cv, (c, ip, id) => c.dequeueConfiguredReusableCell(reg, ip, id));
    const snap = new NSDiffableDataSourceSnapshot<string, string>();
    snap.appendSections(['main']);
    snap.appendItems(names);
    ds.apply(snap);
    cv.delegate = {
      contextMenuConfigurationForItemsAt: (_cv, [indexPath]) => new UIContextMenuConfiguration({
        previewProvider: a.withPreview ? () => {
          const p = document.createElement('div');
          p.style.cssText = 'padding:16px;font:17px system-ui';
          p.textContent = names[indexPath.item];
          return p;
        } : null,
        actionProvider: () => menu({ children: [
          action({ title: 'New Issue', image: 'plus' }),
          action({ title: 'Edit Project…', image: 'pencil' }),
          action({ title: 'Archive Project', image: 'archivebox' }),
        ] }),
      }),
    };
    const vc = document.createElement('ui-view-controller');
    vc.title = 'Projects';
    vc.viewBackgroundColor = 'systemGroupedBackground';
    vc.append(cv);
    const nav = document.createElement('ui-navigation-controller');
    nav.append(vc);
    return nav;
  },
};
