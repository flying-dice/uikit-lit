import type { Meta, StoryObj } from '@storybook/web-components-vite';
import {
  UITableView, UITableViewCell, UITableViewController, UICollectionViewController, UIScrollView,
  UICollectionViewCompositionalLayout, UICollectionLayoutListConfiguration, UICollectionViewDiffableDataSource,
  NSDiffableDataSourceSnapshot, UICollectionView, UIListContentConfiguration, UIContextualAction, UISwipeActionsConfiguration,
  type UITableViewStyle,
} from 'uikit-lit';

/**
 * UITableView and its controllers, and UIScrollView. A table is drawn by the same measured list rows as
 * UICollectionView's list layout, driven by UITableView's dataSource / delegate API.
 */
const meta: Meta = { title: 'Components/Tables' };
export default meta;

const projects = [['Mobile App', 'MOB'], ['Website Relaunch', 'WEB'], ['Home Renovation', 'HOME'], ['Kitchen', 'KIT']];

function makeTable(style: UITableViewStyle) {
  const table = new UITableView({ style });
  table.style.cssText = 'display:block;width:390px;height:420px';
  table.register(UITableViewCell, 'cell');
  table.dataSource = {
    numberOfSections: () => 2,
    numberOfRowsInSection: (_tv, section) => (section === 0 ? projects.length : 2),
    titleForHeaderInSection: (_tv, section) => (section === 0 ? 'Projects' : 'Other'),
    titleForFooterInSection: (_tv, section) => (section === 1 ? 'Footer text' : null),
    cellForRowAt: (tv, ip) => {
      const cell = tv.dequeueReusableCell('cell', ip);
      cell.cellStyle = 'subtitle';
      const content = cell.defaultContentConfiguration();
      content.text = ip.section === 0 ? projects[ip.row][0] : `Item ${ip.row + 1}`;
      if (ip.section === 0) content.secondaryText = projects[ip.row][1];
      cell.contentConfiguration = content;
      cell.accessoryType = ip.section === 0 ? 'disclosureIndicator' : ip.row === 0 ? 'checkmark' : 'none';
      return cell;
    },
  };
  table.delegate = {
    trailingSwipeActionsConfigurationForRowAt: () => new UISwipeActionsConfiguration([new UIContextualAction('destructive', 'Delete', (_a, _v, done) => done(true))]),
  };
  table.reloadData();
  return table;
}

const usage = (style: string) => `

\`\`\`ts
const table = new UITableView({ style: '${style}' });
table.register(UITableViewCell, 'cell');
table.dataSource = {
  numberOfSections: () => 2,
  numberOfRowsInSection: (tv, section) => rows[section].length,
  titleForHeaderInSection: (tv, section) => titles[section],
  cellForRowAt: (tv, indexPath) => {
    const cell = tv.dequeueReusableCell('cell', indexPath);
    const content = cell.defaultContentConfiguration();
    content.text = rows[indexPath.section][indexPath.row];
    cell.contentConfiguration = content;
    cell.accessoryType = 'disclosureIndicator';   // none | disclosureIndicator | detailDisclosureButton | checkmark | detailButton
    return cell;
  },
};
table.delegate = { didSelectRowAt: (tv, indexPath) => tv.deselectRow(indexPath, { animated: true }) };
table.reloadData();
\`\`\``;

export const Plain: StoryObj = {
  name: 'UITableView (plain)', parameters: { docs: { description: { story: 'Plain style: full-width rows, section headers and footers.' + usage('plain') } } },
  render: () => makeTable('plain'),
};
export const Grouped: StoryObj = {
  name: 'UITableView (grouped)', parameters: { docs: { description: { story: 'Grouped style. Swipe a row for its trailing action.' + usage('grouped') } } },
  render: () => makeTable('grouped'),
};
export const InsetGrouped: StoryObj = {
  name: 'UITableView (insetGrouped)', parameters: { docs: { description: { story: 'Inset grouped style: rounded sections.' + usage('insetGrouped') } } },
  render: () => makeTable('insetGrouped'),
};

export const TableViewCell: StoryObj = {
  name: 'UITableViewCell (accessory types)',
  parameters: { docs: { description: { story: `UITableViewCell's accessoryType and cell styles. Usage:

\`\`\`ts
const cell = tableView.dequeueReusableCell('cell', indexPath);   // registered class: UITableViewCell
cell.cellStyle = 'value1';                                       // default | subtitle | value1 | value2
const content = cell.defaultContentConfiguration();
content.text = 'Wi-Fi'; content.secondaryText = 'Home';
cell.contentConfiguration = content;
cell.accessoryType = 'detailDisclosureButton';
\`\`\`` } } },
  render: () => {
    const types = ['none', 'disclosureIndicator', 'detailDisclosureButton', 'checkmark', 'detailButton'] as const;
    const table = new UITableView({ style: 'insetGrouped' });
    table.style.cssText = 'display:block;width:390px;height:330px';
    table.register(UITableViewCell, 'cell');
    table.dataSource = {
      numberOfRowsInSection: () => types.length,
      cellForRowAt: (tv, ip) => {
        const cell = tv.dequeueReusableCell('cell', ip);
        cell.cellStyle = 'value1';
        const c = cell.defaultContentConfiguration();
        c.text = types[ip.row]; c.secondaryText = 'Detail';
        cell.contentConfiguration = c;
        cell.accessoryType = types[ip.row];
        return cell;
      },
    };
    table.reloadData();
    return table;
  },
};

export const TableViewControllerStory: StoryObj = {
  name: 'UITableViewController',
  parameters: { docs: { description: { story: `A view controller whose view is a UITableView; it deselects the selected row when it appears. Usage:

\`\`\`ts
const vc = new UITableViewController({ style: 'insetGrouped' });
vc.title = 'Projects';
vc.tableView.register(UITableViewCell, 'cell');
vc.tableView.dataSource = …;
navigationController.push(vc);
\`\`\`` } } },
  render: () => {
    const nav = document.createElement('ui-navigation-controller');
    nav.prefersLargeTitles = true;
    const vc = new UITableViewController({ style: 'insetGrouped' });
    vc.title = 'Projects';
    vc.tableView.register(UITableViewCell, 'cell');
    vc.tableView.dataSource = {
      numberOfRowsInSection: () => projects.length,
      cellForRowAt: (tv, ip) => {
        const cell = tv.dequeueReusableCell('cell', ip);
        const c = cell.defaultContentConfiguration(); c.text = projects[ip.row][0];
        cell.contentConfiguration = c; cell.accessoryType = 'disclosureIndicator';
        return cell;
      },
    };
    vc.tableView.reloadData();
    nav.append(vc);
    return nav;
  },
};

export const CollectionViewControllerStory: StoryObj = {
  name: 'UICollectionViewController',
  parameters: { docs: { description: { story: `A view controller whose view is a UICollectionView. Usage:

\`\`\`ts
const config = new UICollectionLayoutListConfiguration('insetGrouped');
const vc = new UICollectionViewController({ collectionViewLayout: UICollectionViewCompositionalLayout.list(config) });
const registration = new UICollectionView.CellRegistration((cell, indexPath, title) => { … });
vc.dataSource = new UICollectionViewDiffableDataSource(vc.collectionView, (cv, ip, item) => cv.dequeueConfiguredReusableCell(registration, ip, item));
\`\`\`` } } },
  render: () => {
    const nav = document.createElement('ui-navigation-controller');
    const vc = new UICollectionViewController({ collectionViewLayout: UICollectionViewCompositionalLayout.list(new UICollectionLayoutListConfiguration('insetGrouped')) });
    vc.title = 'Projects';
    const reg = new UICollectionView.CellRegistration<HTMLElement & { contentConfiguration: UIListContentConfiguration }, string>((cell, _ip, title) => {
      const c = UIListContentConfiguration.cell(); c.text = title; cell.contentConfiguration = c;
    });
    const ds = new UICollectionViewDiffableDataSource<string, string>(vc.collectionView, (cv, ip, item) => cv.dequeueConfiguredReusableCell(reg, ip, item));
    const snap = new NSDiffableDataSourceSnapshot<string, string>();
    snap.appendSections(['main']); snap.appendItems(projects.map((p) => p[0]));
    ds.apply(snap);
    nav.append(vc);
    return nav;
  },
};

export const ScrollView: StoryObj = {
  name: 'UIScrollView (paging, delegate, scrollRectToVisible)',
  parameters: { docs: { description: { story: `contentOffset, contentSize, isPagingEnabled, the delegate callbacks and scrollRectToVisible over a DOM scroller. Usage:

\`\`\`ts
const scrollView = new UIScrollView();
scrollView.isPagingEnabled = true;
scrollView.contentSize = { width: 3 * 300, height: 160 };
scrollView.delegate = {
  scrollViewDidScroll: (sv) => console.log(sv.contentOffset),
  scrollViewDidEndDecelerating: (sv) => console.log('page', sv.currentPage.x),
};
scrollView.setContentOffset({ x: 300, y: 0 }, true);
scrollView.scrollRectToVisible({ origin: { x: 600, y: 0 }, size: { width: 300, height: 160 } }, true);
\`\`\`` } } },
  render: () => {
    const wrap = document.createElement('div');
    const sv = new UIScrollView();
    sv.style.cssText = 'width:300px;height:160px;background:var(--ui-color-secondary-system-background)';
    sv.isPagingEnabled = true;
    sv.contentSize = { width: 900, height: 160 };
    const status = document.createElement('p');
    status.textContent = 'offset 0, 0';
    sv.delegate = { scrollViewDidScroll: (s) => { status.textContent = `offset ${Math.round(s.contentOffset.x)}, ${Math.round(s.contentOffset.y)} (page ${s.currentPage.x})`; } };
    for (const [i, color] of ['systemBlue', 'systemGreen', 'systemOrange'].entries()) {
      const page = document.createElement('div');
      page.style.cssText = `position:absolute;left:${i * 300}px;top:0;width:300px;height:160px;background:var(--ui-color-${color.replace(/([A-Z])/g, '-$1').toLowerCase()})`;
      sv.append(page);
    }
    const next = document.createElement('button');
    next.textContent = 'scrollRectToVisible(page 3)';
    next.onclick = () => sv.scrollRectToVisible({ origin: { x: 600, y: 0 }, size: { width: 300, height: 160 } }, true);
    wrap.append(sv, status, next);
    return wrap;
  },
};
