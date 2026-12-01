import type { Meta, StoryObj } from '@storybook/web-components-vite';
import {
  UICollectionView, UICollectionViewCompositionalLayout, UICollectionLayoutListConfiguration, UICollectionViewDiffableDataSource,
  NSDiffableDataSourceSnapshot, NSDiffableDataSourceSectionSnapshot, UIListContentConfiguration, UICellAccessory, UIContextualAction, UISwipeActionsConfiguration,
  UIContentUnavailableConfiguration, UIContentUnavailableView, UIAction, UIFont, elementKindSectionHeader,
  UICollectionViewCell, UIBackgroundConfiguration, type UIContentConfiguration,
  UIDragItem, NSItemProvider, UICollectionViewDropProposal,
  NSCollectionLayoutSection, NSCollectionLayoutItem, NSCollectionLayoutGroup, NSCollectionLayoutSize, NSCollectionLayoutDimension,
} from 'uikit-lit';

/**
 * Lists built the UIKit way: a compositional list layout, a diffable data source with a cell registration, list
 * content configurations, accessories and swipe actions — the same code a UIKit app writes.
 */
const meta: Meta = { title: 'Components/Lists' };
export default meta;

const rows: [string, string, string][] = [
  ['Mobile App', 'MOB', 'iphone'], ['Website Relaunch', 'WEB', 'globe'], ['Home Renovation', 'HOME', 'house'],
];

function listScreen(appearance: 'insetGrouped' | 'grouped' | 'plain' | 'sidebar') {
  const nav = document.createElement('ui-navigation-controller');
  nav.prefersLargeTitles = true;
  const vc = document.createElement('ui-view-controller');
  vc.title = 'Projects';
  vc.viewBackgroundColor = appearance === 'plain' ? 'systemBackground' : 'systemGroupedBackground';
  const config = new UICollectionLayoutListConfiguration(appearance);
  config.trailingSwipeActionsConfigurationProvider = () => new UISwipeActionsConfiguration([
    new UIContextualAction('destructive', 'Archive', (_action, _view, completion) => completion(true)),
  ]);
  const cv = document.createElement('ui-collection-view');
  cv.scrolls = false;
  cv.collectionViewLayout = UICollectionViewCompositionalLayout.list(config);
  const reg = new UICollectionView.CellRegistration<HTMLElement & { defaultContentConfiguration(): UIListContentConfiguration; contentConfiguration: UIListContentConfiguration; accessories: unknown[] }, string>((cell, _ip, id) => {
    const [name, key, symbol] = rows.find((r) => r[1] === id)!;
    const c = UIListContentConfiguration.subtitleCell();
    c.text = name; c.secondaryText = key; c.image = symbol;
    cell.contentConfiguration = c;
    cell.accessories = [UICellAccessory.disclosureIndicator()];
  });
  const ds = new UICollectionViewDiffableDataSource<string, string>(cv, (c, ip, id) => c.dequeueConfiguredReusableCell(reg, ip, id));
  const snap = new NSDiffableDataSourceSnapshot<string, string>();
  snap.appendSections(['main']);
  snap.appendItems(rows.map((r) => r[1]));
  ds.apply(snap);
  vc.append(cv);
  nav.append(vc);
  return nav;
}

export const InsetGrouped: StoryObj = {
  name: 'Inset grouped (swipe to archive)',
  parameters: {
    docs: {
      description: {
        story: `Swipe a row to reveal its actions. The list configuration's swipe-actions providers return a
\`UISwipeActionsConfiguration\` of \`UIContextualAction\`s; a full swipe performs the first action. Usage:

\`\`\`ts
const config = new UICollectionLayoutListConfiguration('insetGrouped');
config.trailingSwipeActionsConfigurationProvider = (indexPath) => new UISwipeActionsConfiguration([
  new UIContextualAction('destructive', 'Archive', (action, view, completion) => completion(true)),
]);
// leadingSwipeActionsConfigurationProvider works the same; set action.image = 'archivebox' and action.backgroundColor to restyle.
\`\`\``,
      },
    },
  },
  render: () => listScreen('insetGrouped'),
};
export const Plain: StoryObj = {
  parameters: { docs: { description: { story: `UICollectionLayoutListConfiguration appearance \`plain\`. Usage:\n\n\`\`\`ts\nconst config = new UICollectionLayoutListConfiguration('plain');\ncv.collectionViewLayout = UICollectionViewCompositionalLayout.list(config);\n\`\`\`` } } },
  render: () => listScreen('plain'),
};
export const Grouped: StoryObj = {
  parameters: { docs: { description: { story: `UICollectionLayoutListConfiguration appearance \`grouped\`. Usage:\n\n\`\`\`ts\nconst config = new UICollectionLayoutListConfiguration('grouped');\ncv.collectionViewLayout = UICollectionViewCompositionalLayout.list(config);\n\`\`\`` } } },
  render: () => listScreen('grouped'),
};

export const CellRegistration: StoryObj = {
  name: 'Cell and header registration (plain list)',
  parameters: {
    docs: {
      description: {
        story: `UICollectionView.CellRegistration configures each cell from its item; UICollectionView.SupplementaryRegistration
configures a section header. A plain list draws a separator above its first row and under every row, the last included. Usage:

\`\`\`ts
const cellRegistration = new UICollectionView.CellRegistration((cell, indexPath, title) => {
  const content = UIListContentConfiguration.cell();
  content.text = title;
  cell.contentConfiguration = content;
});
const headerRegistration = new UICollectionView.SupplementaryRegistration(elementKindSectionHeader, (view) => {
  const content = UIListContentConfiguration.plainHeader();
  content.text = 'Header';
  view.contentConfiguration = content;
});
const dataSource = new UICollectionViewDiffableDataSource(collectionView, (cv, indexPath, item) =>
  cv.dequeueConfiguredReusableCell(cellRegistration, indexPath, item));
dataSource.supplementaryViewProvider = (cv, _kind, indexPath) =>
  cv.dequeueConfiguredReusableSupplementary(headerRegistration, indexPath);
\`\`\``,
      },
    },
  },
  render: () => {
    const cv = document.createElement('ui-collection-view');
    cv.scrolls = false;
    cv.style.cssText = 'display:block;width:390px;height:300px';
    cv.collectionViewLayout = UICollectionViewCompositionalLayout.list(new UICollectionLayoutListConfiguration('plain'));
    type ListCell = HTMLElement & { contentConfiguration: UIListContentConfiguration };
    const cellRegistration = new UICollectionView.CellRegistration<ListCell, string>((cell, _ip, title) => {
      const content = UIListContentConfiguration.cell();
      content.text = title;
      cell.contentConfiguration = content;
    });
    const headerRegistration = new UICollectionView.SupplementaryRegistration<ListCell>(elementKindSectionHeader, (view) => {
      const content = UIListContentConfiguration.plainHeader();
      content.text = 'Header';
      view.contentConfiguration = content;
    });
    const ds = new UICollectionViewDiffableDataSource<string, string>(cv, (c, ip, item) => c.dequeueConfiguredReusableCell(cellRegistration, ip, item));
    ds.supplementaryViewProvider = (c, _kind, ip) => c.dequeueConfiguredReusableSupplementary(headerRegistration, ip);
    const snap = new NSDiffableDataSourceSnapshot<string, string>();
    snap.appendSections(['main']);
    snap.appendItems(['Title', 'Another title']);
    ds.apply(snap);
    return cv;
  },
};

export const ContentUnavailable: StoryObj<{ image: string; text: string; secondaryText: string; buttonTitle: string }> = {
  name: 'Content unavailable (empty state)',
  args: { image: 'star', text: 'No Favorites', secondaryText: 'Items you favorite appear here.', buttonTitle: 'Browse' },
  parameters: {
    docs: {
      description: {
        story: `UIContentUnavailableConfiguration.empty() with an image, text, secondary text and a button. Usage:

\`\`\`ts
const config = UIContentUnavailableConfiguration.empty();
config.image = 'star';
config.text = 'No Favorites';
config.secondaryText = 'Items you favorite appear here.';
config.button.title = 'Browse';
config.button.style = 'plain';
config.buttonProperties.primaryAction = new UIAction({ title: 'Browse', handler: () => browse() });
viewController.contentUnavailableConfiguration = config; // nil hides it
// or as a view: new UIContentUnavailableView(config)
\`\`\``,
      },
    },
  },
  render: (a) => {
    const config = UIContentUnavailableConfiguration.empty();
    config.image = a.image; config.text = a.text; config.secondaryText = a.secondaryText;
    config.button.title = a.buttonTitle; config.button.style = 'plain';
    config.buttonProperties.primaryAction = new UIAction({ title: a.buttonTitle, handler: () => {} });
    const view = new UIContentUnavailableView(config);
    view.style.cssText = 'display:flex;width:390px;height:400px';
    return view;
  },
};

export const ListContentConfiguration: StoryObj = {
  name: 'List content configuration (subtitle cell, text properties)',
  parameters: {
    docs: {
      description: {
        story: `UIListContentConfiguration describes a cell's text, secondary text and image. \`subtitleCell()\` stacks the secondary
text under the text; \`textProperties\` and \`secondaryTextProperties\` override font, colour and line count. Long text wraps and
the row grows, as in UIKit. Usage:

\`\`\`ts
const content = UIListContentConfiguration.subtitleCell();
content.text = 'Offline map downloads for saved trails and the routes between them';
content.secondaryText = 'MOB-4 · In Progress';
content.textProperties.font = UIFont.preferredFont('body');
content.secondaryTextProperties.font = UIFont.preferredFont('subheadline');
cell.contentConfiguration = content;
\`\`\``,
      },
    },
  },
  render: () => {
    const cv = document.createElement('ui-collection-view');
    cv.scrolls = false;
    cv.style.cssText = 'display:block;width:390px;height:300px';
    cv.collectionViewLayout = UICollectionViewCompositionalLayout.list(new UICollectionLayoutListConfiguration('plain'));
    type ListCell = HTMLElement & { contentConfiguration: UIListContentConfiguration; accessories: unknown };
    const reg = new UICollectionView.CellRegistration<ListCell, string>((cell, _ip, title) => {
      const content = UIListContentConfiguration.subtitleCell();
      content.text = title;
      content.secondaryText = 'MOB-4 · In Progress';
      content.secondaryTextProperties.font = UIFont.preferredFont('subheadline');
      cell.contentConfiguration = content;
    });
    const ds = new UICollectionViewDiffableDataSource<string, string>(cv, (c, ip, item) => c.dequeueConfiguredReusableCell(reg, ip, item));
    const snap = new NSDiffableDataSourceSnapshot<string, string>();
    snap.appendSections(['main']);
    snap.appendItems(['Offline map downloads', 'Offline map downloads for saved trails and the routes between them']);
    ds.apply(snap);
    return cv;
  },
};

export const DiffableDataSource: StoryObj = {
  name: 'Diffable data source (outline, reorder)',
  parameters: {
    docs: {
      description: {
        story: `A diffable data source drives the list from snapshots. A section snapshot holds one section as a tree
(append to a parent, expand and collapse), \`apply(sectionSnapshot, { to })\` shows its visible items, and
\`reorderingHandlers\` lets users drag rows to reorder them; \`didReorder\` receives the transaction. Usage:

\`\`\`ts
const dataSource = new UICollectionViewDiffableDataSource(collectionView, (cv, indexPath, item) =>
  cv.dequeueConfiguredReusableCell(cellRegistration, indexPath, item));
const outline = new NSDiffableDataSourceSectionSnapshot<string>();
outline.append(['Product Brief', 'Meeting Notes']);
outline.append(['Personas', 'Release Plan'], 'Product Brief');
outline.expand(['Product Brief']);
dataSource.apply(outline, { to: 'pages' });
dataSource.reorderingHandlers.canReorderItem = () => true;
dataSource.reorderingHandlers.didReorder = (transaction) => console.log(transaction.difference);
\`\`\``,
      },
    },
  },
  render: () => {
    const cv = document.createElement('ui-collection-view');
    cv.scrolls = false;
    cv.collectionViewLayout = UICollectionViewCompositionalLayout.list(new UICollectionLayoutListConfiguration('insetGrouped'));
    const parents = new Set(['Product Brief']);
    const reg = new UICollectionView.CellRegistration<HTMLElement & { contentConfiguration: UIListContentConfiguration; accessories: unknown[] }, string>((cell, _ip, id) => {
      const c = UIListContentConfiguration.cell();
      c.text = id; c.image = 'doc.text';
      cell.contentConfiguration = c;
      cell.accessories = parents.has(id) ? [UICellAccessory.outlineDisclosure(), UICellAccessory.reorder()] : [UICellAccessory.reorder()];
    });
    const ds = new UICollectionViewDiffableDataSource<string, string>(cv, (c, ip, id) => c.dequeueConfiguredReusableCell(reg, ip, id));
    ds.reorderingHandlers.canReorderItem = () => true;
    const outline = new NSDiffableDataSourceSectionSnapshot<string>();
    outline.append(['Product Brief', 'Meeting Notes']);
    outline.append(['Personas', 'Release Plan'], 'Product Brief');
    outline.expand(['Product Brief']);
    const snap = new NSDiffableDataSourceSnapshot<string, string>();
    snap.appendSections(['pages']);
    ds.apply(snap);
    ds.apply(outline, { to: 'pages' });
    cv.isEditing = true;
    return cv;
  },
};

export const SelectionAndPrimaryAction: StoryObj = {
  name: 'Selection and primary action',
  parameters: {
    docs: {
      description: {
        story: `Single selection by default; \`allowsMultipleSelectionDuringEditing\` turns on multiselect while editing; \`performPrimaryActionForItemAt\` fires on a tap outside editing, also with \`allowsSelection = false\`.
\`\`\`ts
cv.allowsMultipleSelectionDuringEditing = true;
cv.delegate = { performPrimaryActionForItemAt: (_cv, indexPath) => open(indexPath) };
cv.isEditing = true;
\`\`\``,
      },
    },
  },
  render: () => {
    const cv = document.createElement('ui-collection-view');
    cv.scrolls = false;
    cv.allowsMultipleSelectionDuringEditing = true;
    cv.isEditing = true;
    cv.delegate = { performPrimaryActionForItemAt: (_cv, ip) => console.log('primary action', ip) };
    cv.collectionViewLayout = UICollectionViewCompositionalLayout.list(new UICollectionLayoutListConfiguration('insetGrouped'));
    const reg = new UICollectionView.CellRegistration<HTMLElement & { contentConfiguration: UIListContentConfiguration }, string>((cell, _ip, id) => {
      const c = UIListContentConfiguration.cell();
      c.text = id;
      cell.contentConfiguration = c;
    });
    const ds = new UICollectionViewDiffableDataSource<string, string>(cv, (c, ip, id) => c.dequeueConfiguredReusableCell(reg, ip, id));
    const snap = new NSDiffableDataSourceSnapshot<string, string>();
    snap.appendSections(['main']);
    snap.appendItems(['One', 'Two', 'Three']);
    ds.apply(snap);
    return cv;
  },
};

export const CompositionalSections: StoryObj = {
  name: 'Compositional sections (list + grid + orthogonal)',
  parameters: {
    docs: {
      description: {
        story: `A section provider returns an NSCollectionLayoutSection per section: \`.list\` for an inset-grouped list (its contentInsets are the width-stepped layout margin), or a group of items with fractional / absolute / estimated sizes, \`interItemSpacing\`, \`interGroupSpacing\`, \`contentInsets\` and \`orthogonalScrollingBehavior\`.
\`\`\`ts
const layout = new UICollectionViewCompositionalLayout((index, environment) => {
  if (index === 0) return NSCollectionLayoutSection.list(new UICollectionLayoutListConfiguration('insetGrouped'), environment);
  const item = new NSCollectionLayoutItem(NSCollectionLayoutSize.of(NSCollectionLayoutDimension.fractionalWidth(1), NSCollectionLayoutDimension.fractionalHeight(1)));
  const group = NSCollectionLayoutGroup.horizontal(NSCollectionLayoutSize.of(NSCollectionLayoutDimension.fractionalWidth(0.4), NSCollectionLayoutDimension.absolute(80)), [item]);
  const section = new NSCollectionLayoutSection(group);
  section.interGroupSpacing = 12;
  section.contentInsets = { top: 12, leading: 20, bottom: 12, trailing: 20 };
  section.orthogonalScrollingBehavior = 'continuous';
  return section;
});
\`\`\``,
      },
    },
  },
  render: () => {
    const cv = document.createElement('ui-collection-view');
    cv.scrolls = false;
    cv.collectionViewLayout = new UICollectionViewCompositionalLayout((index, environment) => {
      if (index === 0) return NSCollectionLayoutSection.list(new UICollectionLayoutListConfiguration('insetGrouped'), environment);
      const item = new NSCollectionLayoutItem(NSCollectionLayoutSize.of(NSCollectionLayoutDimension.fractionalWidth(1), NSCollectionLayoutDimension.fractionalHeight(1)));
      const group = NSCollectionLayoutGroup.horizontal(NSCollectionLayoutSize.of(NSCollectionLayoutDimension.fractionalWidth(0.4), NSCollectionLayoutDimension.absolute(80)), [item]);
      const section = new NSCollectionLayoutSection(group);
      section.interGroupSpacing = 12;
      section.contentInsets = { top: 12, leading: 20, bottom: 12, trailing: 20 };
      section.orthogonalScrollingBehavior = 'continuous';
      return section;
    });
    const reg = new UICollectionView.CellRegistration<HTMLElement & { contentConfiguration: UIListContentConfiguration }, string>((cell, _ip, id) => {
      const c = UIListContentConfiguration.cell();
      c.text = id;
      cell.contentConfiguration = c;
    });
    const ds = new UICollectionViewDiffableDataSource<string, string>(cv, (c, ip, id) => c.dequeueConfiguredReusableCell(reg, ip, id));
    const snap = new NSDiffableDataSourceSnapshot<string, string>();
    snap.appendSections(['list', 'cards']);
    snap.appendItems(['One', 'Two'], 'list');
    snap.appendItems(['Card A', 'Card B', 'Card C', 'Card D'], 'cards');
    ds.apply(snap);
    return cv;
  },
};

export const CustomCellConfiguration: StoryObj = {
  name: 'Custom content configuration and background',
  parameters: {
    docs: {
      description: {
        story: `A cell shows a custom \`UIContentConfiguration\` (its \`makeContentView()\` returns a \`UIContentView\`, reused while the configuration type stays the same) on a \`UIBackgroundConfiguration\` (\`listCell()\`, \`clear()\`, \`cornerRadius\`, stroke, insets).
\`\`\`ts
class IssueConfiguration implements UIContentConfiguration {
  constructor(readonly title: string) {}
  makeContentView() { return new IssueContentView(this); }
}
cell.contentConfiguration = new IssueConfiguration('MOB-7');
const background = UIBackgroundConfiguration.listCell();
background.cornerRadius = 16;
cell.backgroundConfiguration = background;
\`\`\``,
      },
    },
  },
  render: () => {
    class IssueContentView extends HTMLElement {
      #configuration!: IssueConfiguration;
      get configuration() { return this.#configuration; }
      set configuration(c: IssueConfiguration) { this.#configuration = c; this.textContent = c.title; this.style.cssText = 'display:block;padding:12px 16px;font:600 17px -apple-system,system-ui'; }
    }
    customElements.get('story-issue-content') ?? customElements.define('story-issue-content', IssueContentView);
    class IssueConfiguration implements UIContentConfiguration {
      constructor(readonly title: string) {}
      makeContentView() { const v = new IssueContentView(); v.configuration = this; return v as HTMLElement & { configuration: UIContentConfiguration }; }
    }
    const wrap = document.createElement('div');
    wrap.style.cssText = 'display:flex;flex-direction:column;gap:12px;width:360px;padding:16px';
    for (const [title, radius] of [['MOB-6 Onboarding', 16], ['MOB-7 Dynamic Type', 16], ['MOB-8 Elevation chart', 8]] as const) {
      const cell = document.createElement('ui-collection-view-cell') as UICollectionViewCell;
      const bg = UIBackgroundConfiguration.listCell();
      bg.cornerRadius = radius;
      cell.backgroundConfiguration = bg;
      cell.contentConfiguration = new IssueConfiguration(title);
      wrap.append(cell);
    }
    return wrap;
  },
};

export const DragAndDrop: StoryObj = {
  name: 'Drag and drop (reorder between lists)',
  parameters: {
    docs: {
      description: {
        story: `Set \`dragInteractionEnabled\`, a \`dragDelegate\` (what to lift) and a \`dropDelegate\` (where it may land and what
to do on drop). Press and move a row to lift it, drop it in the other list. Usage:

\`\`\`ts
collectionView.dragInteractionEnabled = true;
collectionView.dragDelegate = {
  itemsForBeginning: (cv, session, indexPath) => {
    const item = new UIDragItem(new NSItemProvider(ids[indexPath.item]));
    item.localObject = ids[indexPath.item];
    return [item];
  },
};
collectionView.dropDelegate = {
  dropSessionDidUpdate: () => new UICollectionViewDropProposal('move', 'insertAtDestinationIndexPath'),
  performDrop: (cv, coordinator) => { /* move coordinator.items, then coordinator.drop(item, toItemAt) */ },
};
\`\`\``,
      },
    },
  },
  render: () => {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'display:flex;gap:16px;width:760px;height:320px';
    const lists = [['Mobile App', 'Website Relaunch', 'Home Renovation'], ['Done']];
    const cvs = lists.map((ids) => {
      const cv = document.createElement('ui-collection-view');
      cv.style.cssText = 'flex:1';
      cv.collectionViewLayout = UICollectionViewCompositionalLayout.list(new UICollectionLayoutListConfiguration('insetGrouped'));
      const reg = new UICollectionView.CellRegistration<HTMLElement & { contentConfiguration: UIListContentConfiguration }, string>((cell, _ip, id) => {
        const c = UIListContentConfiguration.cell(); c.text = id; cell.contentConfiguration = c;
      });
      const ds = new UICollectionViewDiffableDataSource<string, string>(cv, (c, ip, id) => c.dequeueConfiguredReusableCell(reg, ip, id));
      const apply = () => { const snap = new NSDiffableDataSourceSnapshot<string, string>(); snap.appendSections(['main']); snap.appendItems(ids); ds.apply(snap); };
      apply();
      cv.dragInteractionEnabled = true;
      cv.dragDelegate = {
        itemsForBeginning: (_cv, _s, ip) => { const item = new UIDragItem(new NSItemProvider(ids[ip.item])); item.localObject = ids[ip.item]; return [item]; },
      };
      cv.dropDelegate = {
        dropSessionDidUpdate: () => new UICollectionViewDropProposal('move', 'insertAtDestinationIndexPath'),
        performDrop: (_cv, coordinator) => {
          for (const { dragItem } of coordinator.items) {
            const id = dragItem.localObject as string;
            for (const l of lists) { const i = l.indexOf(id); if (i >= 0) l.splice(i, 1); }
            ids.splice(Math.min(coordinator.destinationIndexPath?.item ?? ids.length, ids.length), 0, id);
          }
          cvs.forEach((x) => x.apply());
        },
      };
      return Object.assign(cv, { apply });
    });
    wrap.append(...cvs);
    return wrap;
  },
};
