import type { Meta, StoryObj } from '@storybook/web-components-vite';
import {
  UICollectionView, UICollectionViewCompositionalLayout, UICollectionLayoutListConfiguration, UICollectionViewDiffableDataSource,
  NSDiffableDataSourceSnapshot, UIListContentConfiguration, UICellAccessory, UIContextualAction, UISwipeActionsConfiguration,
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

export const InsetGrouped: StoryObj = { name: 'Inset grouped (swipe to archive)', render: () => listScreen('insetGrouped') };
export const Plain: StoryObj = { render: () => listScreen('plain') };
export const Grouped: StoryObj = { render: () => listScreen('grouped') };
